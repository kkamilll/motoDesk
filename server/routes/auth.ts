import crypto from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { getRepo } from '../db/index.js';
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  signToken,
  extractToken,
  verifyToken,
  setAuthCookie,
  clearAuthCookie
} from '../auth.js';
import { IS_PROD, SETUP_TOKEN, isValidSetupToken } from '../config.js';
import { HttpError } from '../errors.js';
import type { AuthedRequest } from '../permissions.js';
import { serialize } from '../services/orders.js';
import { cleanString, isValidEmail } from '../validation.js';

/** Hash porównywany przy nieistniejącym koncie, by czas odpowiedzi nie zdradzał, czy e-mail istnieje. */
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

const LOCKOUT_MS = 5 * 60 * 1000;
/** Blokada pary adres IP + konto: obca osoba nie zablokuje logowania właścicielowi. */
const MAX_FAILS_PER_CLIENT = 6;
/** Wyższy próg dla samego konta zatrzymuje atak rozproszony na wiele adresów IP. */
const MAX_FAILS_PER_ACCOUNT = 60;

const failedLogins = new Map<string, { count: number; expiresAt: number }>();

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of failedLogins) if (entry.expiresAt <= now) failedLogins.delete(key);
}, LOCKOUT_MS).unref();

function activeFailures(key: string) {
  const entry = failedLogins.get(key);
  return entry && entry.expiresAt > Date.now() ? entry : undefined;
}

function registerFailure(key: string): number {
  const count = (activeFailures(key)?.count ?? 0) + 1;
  failedLogins.set(key, { count, expiresAt: Date.now() + LOCKOUT_MS });
  return count;
}

export function createAuthRouter(requireAuth: RequestHandler, authLimiter: RequestHandler): Router {
  const router = Router();

  router.get('/setup-status', async (_req, res) => {
    const repo = getRepo();
    // Podpowiedź loginu wyłącznie lokalnie - w produkcji nie ujawniamy żadnych kont
    const devLogin = IS_PROD ? undefined : (await repo.listUsers()).find(u => u.role === 'admin')?.email;
    res.json({
      needsSetup: (await repo.countUsers()) === 0,
      devLogin,
      requiresSetupToken: IS_PROD,
      setupAvailable: !IS_PROD || Boolean(SETUP_TOKEN)
    });
  });

  router.post('/setup', authLimiter, async (req, res) => {
    const repo = getRepo();
    if ((await repo.countUsers()) > 0) {
      res.status(403).json({ error: 'System został już skonfigurowany.' });
      return;
    }
    const { name, email, password, setupToken } = (req.body ?? {}) as {
      name?: string;
      email?: string;
      password?: string;
      setupToken?: string;
    };
    if (IS_PROD) {
      if (!SETUP_TOKEN) {
        res.status(403).json({
          error:
            'Konfiguracja przez przeglądarkę jest wyłączona. Ustaw na serwerze zmienną SETUP_TOKEN albo DEFAULT_ADMIN_EMAIL i DEFAULT_ADMIN_PASSWORD.'
        });
        return;
      }
      if (!isValidSetupToken(setupToken)) {
        await repo.logAudit({
          actorEmail: typeof email === 'string' ? email.slice(0, 160) : 'anonymous',
          actorRole: 'anonymous',
          action: 'SETUP_TOKEN_INVALID',
          details: 'Nieudana próba założenia konta administratora (zły klucz konfiguracyjny)'
        });
        res.status(403).json({ error: 'Nieprawidłowy klucz konfiguracyjny (SETUP_TOKEN).' });
        return;
      }
    }
    const cleanName = cleanString(name, 120);
    if (!cleanName || !isValidEmail(email)) {
      res.status(400).json({ error: 'Podaj poprawne imię oraz adres e-mail.' });
      return;
    }
    const passError = validatePasswordStrength(password || '');
    if (passError) {
      res.status(400).json({ error: passError });
      return;
    }

    // Ponowne sprawdzenie w kolejce: dwa równoległe żądania nie założą dwóch administratorów
    const created = await serialize(async () => {
      if ((await repo.countUsers()) > 0) throw new HttpError(403, 'System został już skonfigurowany.');
      return repo.createUser({
        id: `u-${crypto.randomUUID()}`,
        name: cleanName,
        email: email.trim().toLowerCase(),
        passwordHash: hashPassword(password!),
        role: 'admin',
        createdAt: new Date().toISOString()
      });
    });

    const token = signToken({
      userId: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
      tokenVersion: 1
    });
    setAuthCookie(res, token);
    res.status(201).json({ user: created });
  });

  router.post('/login', authLimiter, async (req, res) => {
    const repo = getRepo();
    const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
    if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Podaj poprawny adres e-mail i hasło.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const accountKey = normalizedEmail;
    const clientKey = `${req.ip}|${normalizedEmail}`;
    // Próba jest liczona z góry, więc równoległe żądania nie prześlizgną się pod limitem
    const byClient = activeFailures(clientKey);
    const byAccount = activeFailures(accountKey);
    const lock =
      byClient && byClient.count >= MAX_FAILS_PER_CLIENT
        ? byClient
        : byAccount && byAccount.count >= MAX_FAILS_PER_ACCOUNT
        ? byAccount
        : undefined;
    if (lock) {
      const minsLeft = Math.ceil((lock.expiresAt - Date.now()) / 60_000);
      res.status(429).json({ error: `Zbyt wiele błędnych prób logowania. Spróbuj ponownie za ${minsLeft} min.` });
      return;
    }
    const failures = registerFailure(clientKey);
    registerFailure(accountKey);

    const user = await repo.findUserByEmail(normalizedEmail);
    const passwordOk = verifyPassword(password, user ? user.password_hash : DUMMY_PASSWORD_HASH);
    if (!user || !passwordOk) {
      await repo.logAudit({
        actorEmail: normalizedEmail,
        actorRole: 'anonymous',
        action: 'LOGIN_FAILED',
        details: `Nieudana próba logowania (${failures}/${MAX_FAILS_PER_CLIENT})`
      });
      res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
      return;
    }

    failedLogins.delete(clientKey);
    failedLogins.delete(accountKey);
    await repo.logAudit({
      actorEmail: user.email,
      actorRole: user.role,
      action: 'LOGIN_OK',
      details: 'Zalogowano do panelu warsztatu'
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.token_version
    });
    setAuthCookie(res, token);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.created_at
      }
    });
  });

  router.post('/logout', async (req, res) => {
    const token = extractToken(req);
    if (token) {
      const payload = verifyToken(token);
      if (payload) {
        await getRepo().bumpTokenVersion(payload.userId);
      }
    }
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
    const user = await getRepo().findUserById(req.user!.userId);
    if (!user) {
      res.status(401).json({ error: 'Użytkownik nie istnieje.' });
      return;
    }
    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.created_at
      }
    });
  });

  router.post('/change-password', requireAuth, authLimiter, async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const { currentPassword, newPassword } = (req.body ?? {}) as { currentPassword?: string; newPassword?: string };
    const user = await repo.findUserById(req.user!.userId);
    if (!user || typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.password_hash)) {
      res.status(400).json({ error: 'Aktualne hasło jest nieprawidłowe.' });
      return;
    }
    const passError = validatePasswordStrength(newPassword || '');
    if (passError) {
      res.status(400).json({ error: passError });
      return;
    }

    const newVersion = await repo.updateUserPassword(user.id, hashPassword(newPassword!));
    await repo.logAudit({
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      details: 'Zmieniono hasło i unieważniono poprzednie sesje'
    });
    const freshToken = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: newVersion
    });
    setAuthCookie(res, freshToken);
    res.json({ ok: true });
  });

  return router;
}
