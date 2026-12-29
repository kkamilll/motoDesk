/**
 * Zastępuje serwer w wersji na GitHub Pages: uruchamia prawdziwe trasy z server/routes,
 * a dane trzyma w localStorage. Nic nie jest wysyłane do internetu.
 */
import type { RequestHandler } from 'express';
import { loadDemoData } from '../../server/db/demoData';
import { setRepo } from '../../server/db/repo';
import type { WorkshopRepository } from '../../server/db/types';
import { HttpError } from '../../server/errors';
import { createCrmRouter } from '../../server/routes/crm';
import { createOrdersRouter } from '../../server/routes/orders';
import { createPublicRouter } from '../../server/routes/public';
import { createWorkshopRouter } from '../../server/routes/workshop';
import { buildExportPayload } from '../../server/services/exportData';
import { importBackup } from '../../server/services/importData';
import { serialize } from '../../server/services/orders';
import type { UserAccount, UserRole } from '../types/workshop';
import { demoRepo, loadState, saveState } from './repo';
import type { DemoResponse, DemoRouter } from './router';

const SESSION_KEY = 'motodesk-demo-role';
const repo = demoRepo as WorkshopRepository;

const ACCOUNTS: Record<UserRole, UserAccount> = {
  admin: { id: 'demo-admin', name: 'Administrator', email: 'admin@demo.local', role: 'admin', createdAt: '2024-01-01' },
  doradca: { id: 'demo-doradca', name: 'Doradca', email: 'doradca@demo.local', role: 'doradca', createdAt: '2024-01-01' },
  mechanik: { id: 'demo-mechanik', name: 'Mechanik', email: 'mechanik@demo.local', role: 'mechanik', createdAt: '2024-01-01' }
};

let currentRole: UserRole | null = null;

function readSession(): UserRole | null {
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    return saved && Object.hasOwn(ACCOUNTS, saved) ? (saved as UserRole) : null;
  } catch {
    return currentRole;
  }
}

function writeSession(role: UserRole | null): void {
  currentRole = role;
  try {
    if (role) sessionStorage.setItem(SESSION_KEY, role);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* brak dostępu do sessionStorage — sesja trwa do odświeżenia strony */
  }
}

const noLimit: RequestHandler = (_req, _res, next) => next();
const demoRouter = (router: unknown) => router as DemoRouter;
const publicRoutes = demoRouter(createPublicRouter(noLimit, noLimit));
const staffRoutes = [createCrmRouter(), createWorkshopRouter(), createOrdersRouter()].map(demoRouter);

let ready: Promise<void> | null = null;

async function start(): Promise<void> {
  setRepo(repo);
  if (!loadState()) {
    await loadDemoData(repo);
    saveState();
  }
  // Akceptacja kosztorysu w drugiej karcie ma być widoczna w panelu po odświeżeniu danych
  globalThis.window?.addEventListener('storage', () => loadState());
}

const bootstrap = async () => ({ ...(await buildExportPayload(repo)), features: { demoReset: true } });

/** Trasy, które na serwerze zależą od haseł, sesji lub plików na dysku. */
async function handleDemoRoute(route: string, body: unknown, user: UserAccount | null): Promise<unknown> {
  if (route === 'POST /auth/login') {
    const role = (body as { role?: string } | undefined)?.role ?? '';
    if (!Object.hasOwn(ACCOUNTS, role)) throw new HttpError(400, 'Wybierz rolę.');
    writeSession(role as UserRole);
    return { user: ACCOUNTS[role as UserRole] };
  }
  if (route === 'POST /auth/logout') {
    writeSession(null);
    return { ok: true };
  }
  if (!user) throw new HttpError(401, 'Wymagane zalogowanie.');
  if (route === 'GET /auth/me') return { user };
  if (route === 'GET /bootstrap') return bootstrap();

  const adminRoutes: Record<string, () => Promise<unknown>> = {
    'GET /audit-logs': () => repo.listAuditLogs(40),
    'GET /export': () => buildExportPayload(repo),
    'POST /import': async () => {
      await serialize(() => importBackup(repo, (body ?? {}) as Record<string, unknown>));
      return bootstrap();
    },
    'POST /reset-demo': async () => {
      await serialize(() => loadDemoData(repo));
      return bootstrap();
    }
  };
  if (!Object.hasOwn(adminRoutes, route)) return undefined;
  if (user.role !== 'admin') throw new HttpError(403, 'Brak uprawnień do wykonania tej operacji.');
  return adminRoutes[route]();
}

export async function demoRequest(url: string, method = 'GET', rawBody?: string): Promise<{ status: number; body: unknown }> {
  await (ready ??= start());
  const path = url.replace(/^\/api/, '');
  const body: unknown = rawBody ? JSON.parse(rawBody) : undefined;
  const role = readSession();
  const user = role ? ACCOUNTS[role] : null;

  try {
    let response: DemoResponse | { statusCode: number; body: unknown } | null = null;
    if (path.startsWith('/public/')) {
      response = await publicRoutes.handle({ method, path: path.slice('/public'.length), params: {}, body });
    } else {
      const own = await handleDemoRoute(`${method} ${path}`, body, user);
      if (own !== undefined) response = { statusCode: 200, body: own };
      for (const router of staffRoutes) {
        response ??= await router.handle({ method, path, params: {}, body, user: { ...user!, userId: user!.id } });
      }
    }
    if (!response) throw new HttpError(404, 'Ta funkcja nie jest dostępna w wersji demo.');
    // Kopia jak po przejściu przez sieć: widoki nie mogą zmieniać danych „na serwerze”
    return { status: response.statusCode, body: JSON.parse(JSON.stringify(response.body ?? null)) as unknown };
  } catch (err) {
    if (err instanceof HttpError) return { status: err.status, body: { error: err.message } };
    throw err;
  } finally {
    if (method !== 'GET') saveState();
  }
}
