import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { getRepo } from './db/index.js';
import { requireCsrfHeader, createRequireAuth } from './auth.js';
import { DEMO_RESET_ENABLED } from './config.js';
import { HttpError } from './errors.js';
import { requireRole } from './permissions.js';
import { buildExportPayload } from './services/exportData.js';
import { createAuthRouter } from './routes/auth.js';
import { createPublicRouter } from './routes/public.js';
import { createCrmRouter } from './routes/crm.js';
import { createWorkshopRouter } from './routes/workshop.js';
import { createOrdersRouter } from './routes/orders.js';
import { createAdminRouter } from './routes/admin.js';

/**
 * Ilu serwerom pośredniczącym wierzyć w kwestii adresu klienta. Zbyt szerokie zaufanie pozwala
 * podrobić X-Forwarded-For i ominąć limity prób logowania, więc domyślnie ufamy tylko proxy
 * działającemu na tej samej maszynie. Za zewnętrznym proxy ustaw TRUST_PROXY=1.
 */
function resolveTrustProxy(): number | string {
  const hops = Number.parseInt(process.env.TRUST_PROXY ?? '', 10);
  return Number.isInteger(hops) && hops >= 0 ? hops : 'loopback';
}

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', resolveTrustProxy());

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          fontSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"]
        }
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'no-referrer' }
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });

  // Odpowiedzi API zawierają dane osobowe — nie mogą zostać w pamięci przeglądarki ani proxy
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(cookieParser());
  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false
    })
  );

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Zbyt wiele prób logowania. Spróbuj ponownie za 15 minut.' }
  });

  const publicTrackLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Zbyt wiele zapytań. Odczekaj chwilę przed ponowną próbą.' }
  });

  const publicBookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Wysłano zbyt wiele zgłoszeń. Zadzwoń do nas lub spróbuj ponownie później.' }
  });

  app.use('/api', requireCsrfHeader);

  const requireAuth = createRequireAuth((id) => getRepo().findUserById(id));

  // Duże żądania (import kopii, zdjęcia) wczytujemy dopiero po sprawdzeniu sesji
  app.use('/api/import', requireAuth, requireRole('admin'), express.json({ limit: '25mb' }));
  app.use('/api/orders/:id/photos', requireAuth, express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '512kb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'MotoDesk API',
      timestamp: new Date().toISOString()
    });
  });

  // Auth & public endpoints
  app.use('/api/auth', createAuthRouter(requireAuth, authLimiter));
  app.use('/api/public', createPublicRouter(publicTrackLimiter, publicBookingLimiter));

  // Protected workshop API
  app.use('/api', requireAuth);

  app.get('/api/bootstrap', async (_req, res) => {
    res.json({ ...(await buildExportPayload(getRepo())), features: { demoReset: DEMO_RESET_ENABLED } });
  });

  app.use('/api', createCrmRouter());
  app.use('/api', createWorkshopRouter());
  app.use('/api', createOrdersRouter());
  app.use('/api', createAdminRouter());

  // Unknown API route -> JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Nie znaleziono zasobu API.' });
  });

  // Safe global API error handler
  app.use('/api', (err: Error & { status?: number; expose?: boolean }, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
      res.status(err.status).json({
        error: err.status === 413 ? 'Przesłane dane są zbyt duże.' : 'Niepoprawny format żądania.'
      });
      return;
    }
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Wystąpił wewnętrzny błąd serwera. Spróbuj ponownie.' });
  });

  // Serve built frontend in production
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir, {
      setHeaders: (res, filePath) => {
        const name = path.basename(filePath);
        if (name === 'sw.js' || name === 'index.html' || name.endsWith('.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
