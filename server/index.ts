import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { initDatabase, getRepo, closeDatabase } from './db.js';
import { buildExportPayload, createBackup, listBackups, resolveBackupPath, scheduleBackups } from './backups.js';
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  signToken,
  extractToken,
  verifyToken,
  requireCsrfHeader,
  createRequireAuth,
  requireRole,
  type AuthedRequest
} from './auth.js';
import {
  cleanString,
  cleanNumber,
  isValidEmail,
  isValidRole,
  sanitizeCustomerInput,
  sanitizeVehicleInput,
  sanitizeLaborItems,
  sanitizePartItems,
  sanitizeInspection,
  sanitizeOrderPatch,
  sanitizeBayPatch,
  sanitizeMechanicInput,
  sanitizeInventoryInput,
  sanitizeSettingsInput,
  ValidationError
} from './validation.js';
import type {
  Customer,
  Vehicle,
  RepairOrder,
  Mechanic,
  InventoryItem,
  RepairBay,
  BookingRequest,
  VehicleHistoryEntry,
  ServiceReminder,
  OrderPartItem
} from '../src/types/workshop.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const IS_PROD = process.env.NODE_ENV === 'production';
/** Reset do danych demo kasuje całą bazę — w produkcji tylko po jawnym włączeniu. */
const DEMO_RESET_ENABLED = !IS_PROD || process.env.ALLOW_DEMO_RESET === 'true';
/**
 * Klucz wymagany w produkcji do założenia pierwszego konta administratora,
 * żeby nie mogła tego zrobić dowolna osoba, która pierwsza otworzy stronę.
 */
const SETUP_TOKEN = process.env.SETUP_TOKEN?.trim() || '';
const SETUP_REQUIRES_TOKEN = IS_PROD;

function isValidSetupToken(provided: unknown): boolean {
  if (!SETUP_TOKEN || typeof provided !== 'string') return false;
  const a = crypto.createHash('sha256').update(provided.trim()).digest();
  const b = crypto.createHash('sha256').update(SETUP_TOKEN).digest();
  return crypto.timingSafeEqual(a, b);
}

/** Hash porównywany przy nieistniejącym koncie, by czas odpowiedzi nie zdradzał, czy e-mail istnieje. */
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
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

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean)
  : [];

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : false,
    credentials: true
  })
);

app.use(cookieParser());
app.use('/api/import', express.json({ limit: '2mb' }));
// Zdjęcia z protokołu (zmniejszone w przeglądarce) — wyższy limit tylko dla tej ścieżki
const photoJson = express.json({ limit: '4mb' });
app.use((req, res, next) => {
  if (req.method === 'POST' && /^\/api\/orders\/[^/]+\/photos$/.test(req.path)) {
    photoJson(req, res, next);
    return;
  }
  next();
});
app.use(express.json({ limit: '512kb' }));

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

function param(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] || '' : val || '';
}

function setAuthCookie(res: Response, token: string): void {
  res.cookie('autoserwis_token', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: IS_PROD && process.env.DISABLE_SECURE_COOKIE !== 'true',
    path: '/',
    maxAge: 12 * 60 * 60 * 1000
  });
}

function clearAuthCookie(res: Response): void {
  res.clearCookie('autoserwis_token', {
    httpOnly: true,
    sameSite: 'strict',
    secure: IS_PROD && process.env.DISABLE_SECURE_COOKIE !== 'true',
    path: '/'
  });
}

function generateTrackingCode(): string {
  const raw = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `AS-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

/**
 * Kolejny numer zlecenia w formacie WZ/RRRR/MM/NNN.
 * Numeracja liczona w obrębie miesiąca od najwyższego istniejącego numeru,
 * więc usunięcie zlecenia nie powoduje zdublowania numeru.
 */
async function nextOrderNumber(now = new Date()): Promise<string> {
  const prefix = `WZ/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/`;
  const orders = await getRepo().listOrders();
  let maxSeq = 0;
  for (const o of orders) {
    if (o.orderNumber.startsWith(prefix)) {
      const seq = Number.parseInt(o.orderNumber.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/** Suma ilości części magazynowych (partId) w pozycjach zlecenia. */
function partUsage(parts: OrderPartItem[]): Map<string, number> {
  const usage = new Map<string, number>();
  for (const p of parts) {
    if (p.partId) usage.set(p.partId, (usage.get(p.partId) || 0) + p.quantity);
  }
  return usage;
}

/**
 * Synchronizuje stany magazynowe ze zmianą pozycji części w zleceniu
 * (dodanie → zdjęcie z magazynu, usunięcie → zwrot). Zwraca zmienione kartoteki.
 */
async function syncStockForParts(before: OrderPartItem[], after: OrderPartItem[]): Promise<InventoryItem[]> {
  const repo = getRepo();
  const oldUsage = partUsage(before);
  const newUsage = partUsage(after);
  const ids = new Set([...oldUsage.keys(), ...newUsage.keys()]);
  const changed: InventoryItem[] = [];
  for (const id of ids) {
    const consumed = (newUsage.get(id) || 0) - (oldUsage.get(id) || 0);
    if (Math.abs(consumed) < 1e-9) continue;
    const item = await repo.getInventoryItem(id);
    if (!item) continue;
    const stockQuantity = Math.max(0, Math.round((item.stockQuantity - consumed) * 100) / 100);
    changed.push(await repo.saveInventoryItem({ ...item, stockQuantity }));
  }
  return changed;
}

async function audit(req: AuthedRequest, action: string, details: string): Promise<void> {
  await getRepo().logAudit({
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action,
    details
  });
}

// Per-email brute-force lockout
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_LOGIN_FAILS = 6;
const LOCKOUT_MS = 5 * 60 * 1000;

// Okresowo czyść wygasłe wpisy, żeby mapa nie rosła bez końca przy losowych e-mailach.
setInterval(() => {
  const now = Date.now();
  for (const [email, attempt] of loginAttempts) {
    if (attempt.lockedUntil < now) loginAttempts.delete(email);
  }
}, LOCKOUT_MS).unref();

// ==========================================
// HEALTH CHECK
// ==========================================
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'AutoSerwis Pro API',
    database: getRepo().engine,
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// AUTHENTICATION & FIRST-TIME SETUP
// ==========================================
app.get('/api/auth/setup-status', async (_req, res) => {
  res.json({
    needsSetup: (await getRepo().countUsers()) === 0,
    isDev: !IS_PROD,
    requiresSetupToken: SETUP_REQUIRES_TOKEN,
    setupAvailable: !SETUP_REQUIRES_TOKEN || Boolean(SETUP_TOKEN)
  });
});

app.post('/api/auth/setup', authLimiter, async (req, res) => {
  const repo = getRepo();
  if ((await repo.countUsers()) > 0) {
    res.status(403).json({ error: 'System został już skonfigurowany.' });
    return;
  }
  const { name, email, password, setupToken } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    setupToken?: string;
  };
  if (SETUP_REQUIRES_TOKEN) {
    if (!SETUP_TOKEN) {
      res.status(403).json({
        error:
          'Konfiguracja przez przeglądarkę jest wyłączona. Ustaw na serwerze zmienną SETUP_TOKEN albo DEFAULT_ADMIN_EMAIL i DEFAULT_ADMIN_PASSWORD.'
      });
      return;
    }
    if (!isValidSetupToken(setupToken)) {
      await getRepo().logAudit({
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

  const created = await repo.createUser({
    id: `u-${crypto.randomUUID()}`,
    name: cleanName,
    email: email.trim().toLowerCase(),
    passwordHash: hashPassword(password!),
    role: 'admin',
    createdAt: new Date().toISOString()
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

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const repo = getRepo();
  const { email, password } = req.body as { email?: string; password?: string };
  if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0) {
    res.status(400).json({ error: 'Podaj poprawny adres e-mail i hasło.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const attempt = loginAttempts.get(normalizedEmail);
  if (attempt && attempt.lockedUntil > Date.now()) {
    const minsLeft = Math.ceil((attempt.lockedUntil - Date.now()) / 60000);
    res.status(429).json({
      error: `Konto tymczasowo zablokowane po zbyt wielu błędnych próbach. Spróbuj za ${minsLeft} min.`
    });
    return;
  }

  const user = await repo.findUserByEmail(normalizedEmail);
  const passwordOk = verifyPassword(password, user ? user.password_hash : DUMMY_PASSWORD_HASH);
  if (!user || !passwordOk) {
    const nextCount = (attempt?.count || 0) + 1;
    loginAttempts.set(normalizedEmail, {
      count: nextCount,
      lockedUntil: nextCount >= MAX_LOGIN_FAILS ? Date.now() + LOCKOUT_MS : 0
    });
    await repo.logAudit({
      actorEmail: normalizedEmail,
      actorRole: 'anonymous',
      action: 'LOGIN_FAILED',
      details: `Nieudana próba logowania (${nextCount}/${MAX_LOGIN_FAILS})`
    });
    res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło.' });
    return;
  }

  loginAttempts.delete(normalizedEmail);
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

app.post('/api/auth/logout', async (req, res) => {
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

app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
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

app.post('/api/auth/change-password', requireAuth, authLimiter, async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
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

// ==========================================
// PUBLIC WORKSHOP PROFILE & ONLINE BOOKINGS
// ==========================================
app.get('/api/public/workshop', async (_req, res) => {
  const repo = getRepo();
  const [s, bays, mechanics] = await Promise.all([
    repo.getSettings(),
    repo.listBays(),
    repo.listMechanics()
  ]);
  res.json({
    workshopName: s.workshopName,
    subtitle: s.subtitle,
    address: s.address,
    phone: s.phone,
    email: s.email,
    openingHours: s.openingHours,
    defaultHourlyRate: s.defaultHourlyRate,
    website: s.website,
    baysCount: bays.length,
    mechanicsCount: mechanics.length
  });
});

app.post('/api/public/bookings', publicBookingLimiter, async (req, res) => {
  const repo = getRepo();
  const body = (req.body || {}) as Record<string, unknown>;
  const customerName = cleanString(body.customerName, 120);
  const phone = cleanString(body.phone, 40);
  const vehicleMakeModel = cleanString(body.vehicleMakeModel, 120);
  const preferredDate = cleanString(body.preferredDate, 40);
  const serviceType = cleanString(body.serviceType, 100) || 'Przegląd / Diagnostyka';
  const notes = cleanString(body.notes, 1000);

  if (!customerName || !phone || !vehicleMakeModel || !preferredDate) {
    res.status(400).json({ error: 'Uzupełnij imię, telefon, markę/model pojazdu oraz preferowany termin.' });
    return;
  }
  const bookingEmail = cleanString(body.email, 160);
  if (bookingEmail && !isValidEmail(bookingEmail)) {
    res.status(400).json({ error: 'Podany adres e-mail jest niepoprawny.' });
    return;
  }
  if (!/^[+\d][\d\s()-]{5,}$/.test(phone)) {
    res.status(400).json({ error: 'Podaj poprawny numer telefonu.' });
    return;
  }

  const booking: BookingRequest = {
    id: `bk-${crypto.randomUUID()}`,
    customerName,
    phone,
    email: bookingEmail || undefined,
    vehicleMakeModel,
    plateNumber: cleanString(body.plateNumber, 24).toUpperCase() || undefined,
    preferredDate,
    serviceType,
    notes,
    status: 'nowe',
    createdAt: new Date().toISOString()
  };

  await repo.saveBooking(booking);
  await repo.logAudit({
    actorEmail: `public:${phone}`,
    actorRole: 'klient',
    action: 'BOOKING_CREATED',
    details: `Nowa rezerwacja online: ${customerName} (${vehicleMakeModel}, termin: ${preferredDate})`
  });

  res.status(201).json({
    ok: true,
    id: booking.id,
    message: 'Zgłoszenie zostało wysłane! Skontaktujemy się w celu potwierdzenia godziny.'
  });
});

// ==========================================
// PUBLIC CUSTOMER TRACKING PORTAL (NO AUTH)
// ==========================================
app.get('/api/public/track/:code', publicTrackLimiter, async (req, res) => {
  const repo = getRepo();
  const code = cleanString(param(req.params.code), 40);
  if (!code) {
    res.status(400).json({ error: 'Nieprawidłowy kod śledzenia.' });
    return;
  }

  const order = await repo.getOrderByTrackingCode(code);
  if (!order) {
    res.status(404).json({ error: 'Nie znaleziono zlecenia o podanym kodzie śledzenia.' });
    return;
  }

  const [vehicle, settings] = await Promise.all([
    repo.getVehicle(order.vehicleId),
    repo.getSettings()
  ]);

  res.json({
    orderNumber: order.orderNumber,
    trackingCode: order.trackingCode,
    status: order.status,
    description: order.description,
    customerIssues: order.customerIssues,
    diagnosis: order.diagnosis,
    workPerformed: order.workPerformed,
    recommendations: order.recommendations,
    estimatedCompletionDate: order.estimatedCompletionDate,
    completedDate: order.completedDate,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    paymentStatus: order.paymentStatus,
    customerApproved: Boolean(order.customerApproved),
    customerApprovedAt: order.customerApprovedAt,
    laborItems: order.laborItems.map(l => ({ id: l.id, description: l.description, hours: l.hours, total: l.total })),
    partItems: order.partItems.map(p => ({ id: p.id, name: p.name, quantity: p.quantity, total: p.total, status: p.status })),
    totalLabor: order.totalLabor,
    totalParts: order.totalParts,
    grandTotal: order.grandTotal,
    vehicle: vehicle
      ? {
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year,
          plateNumber: vehicle.plateNumber,
          mileage: order.inspection?.mileageIn || vehicle.mileage
        }
      : null,
    workshop: {
      workshopName: settings.workshopName,
      subtitle: settings.subtitle,
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      openingHours: settings.openingHours
    }
  });
});

app.post('/api/public/track/:code/approve', publicTrackLimiter, async (req, res) => {
  const repo = getRepo();
  const code = cleanString(param(req.params.code), 40);
  const order = await repo.getOrderByTrackingCode(code);
  if (!order) {
    res.status(404).json({ error: 'Nie znaleziono zlecenia.' });
    return;
  }
  if (order.grandTotal <= 0) {
    res.status(400).json({ error: 'Kosztorys nie został jeszcze wyceniony.' });
    return;
  }
  if (order.customerApproved) {
    res.json({ ok: true, customerApproved: true, customerApprovedAt: order.customerApprovedAt });
    return;
  }

  const updated: RepairOrder = {
    ...order,
    customerApproved: true,
    customerApprovedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  await repo.saveOrder(updated);
  await repo.logAudit({
    actorEmail: `klient:${order.trackingCode}`,
    actorRole: 'klient',
    action: 'ESTIMATE_APPROVED',
    details: `Zaakceptowano kosztorys zlecenia ${order.orderNumber} (${order.grandTotal} PLN)`
  });
  res.json({ ok: true, customerApproved: true, customerApprovedAt: updated.customerApprovedAt });
});

// ==========================================
// PROTECTED WORKSHOP API ROUTES
// ==========================================
app.use('/api', requireAuth);

app.get('/api/bootstrap', async (_req, res) => {
  const repo = getRepo();
  const [orders, customers, vehicles, bays, mechanics, inventory, bookings, vehicleHistory, reminders, settings] =
    await Promise.all([
      repo.listOrders(),
      repo.listCustomers(),
      repo.listVehicles(),
      repo.listBays(),
      repo.listMechanics(),
      repo.listInventory(),
      repo.listBookings(),
      repo.listAllVehicleHistory(),
      repo.listReminders(),
      repo.getSettings()
    ]);

  res.json({
    orders,
    customers,
    vehicles,
    bays,
    mechanics,
    inventory,
    bookings,
    vehicleHistory,
    reminders,
    settings,
    features: { demoReset: DEMO_RESET_ENABLED }
  });
});

// Reminders
app.get('/api/reminders', async (_req, res) => res.json(await getRepo().listReminders()));

app.post('/api/reminders', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
  const repo = getRepo();
  const body = (req.body || {}) as Record<string, unknown>;
  const vehicleId = cleanString(body.vehicleId, 80);
  const vehicle = await repo.getVehicle(vehicleId);
  if (!vehicle) {
    res.status(400).json({ error: 'Wybierz istniejący pojazd.' });
    return;
  }
  const title = cleanString(body.title, 200);
  const dueDate = cleanString(body.dueDate, 30);
  if (!title || !dueDate) {
    res.status(400).json({ error: 'Podaj tytuł przypomnienia i termin.' });
    return;
  }

  const reminder: ServiceReminder = {
    id: `rem-${crypto.randomUUID()}`,
    vehicleId: vehicle.id,
    customerId: vehicle.customerId,
    orderId: cleanString(body.orderId, 80) || undefined,
    title,
    dueDate,
    dueMileage: body.dueMileage ? Math.round(cleanNumber(body.dueMileage, 0, 5_000_000, 0)) : undefined,
    notes: cleanString(body.notes, 600) || undefined,
    status: 'oczekujace',
    createdAt: new Date().toISOString()
  };
  res.status(201).json(await repo.saveReminder(reminder));
});

app.patch('/api/reminders/:id', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getReminder(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Przypomnienie nie istnieje.' });
    return;
  }
  const body = (req.body || {}) as Record<string, unknown>;
  const allowed = ['oczekujace', 'wyslane', 'zrealizowane'] as const;
  const status = allowed.includes(body.status as ServiceReminder['status'])
    ? (body.status as ServiceReminder['status'])
    : existing.status;

  const updated: ServiceReminder = {
    ...existing,
    status,
    title: body.title !== undefined ? cleanString(body.title, 200) || existing.title : existing.title,
    dueDate: body.dueDate !== undefined ? cleanString(body.dueDate, 30) || existing.dueDate : existing.dueDate,
    notes: body.notes !== undefined ? cleanString(body.notes, 600) || undefined : existing.notes,
    sentAt: status === 'wyslane' ? new Date().toISOString() : existing.sentAt
  };
  res.json(await repo.saveReminder(updated));
});

app.delete('/api/reminders/:id', requireRole('admin', 'doradca'), async (req, res) => {
  await getRepo().deleteReminder(param(req.params.id));
  res.json({ ok: true });
});

// Vehicle Permanent Service History
app.get('/api/vehicles/:id/history', async (req, res) => {
  res.json(await getRepo().listVehicleHistory(param(req.params.id)));
});

app.post('/api/vehicles/:id/history', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const vehicleId = param(req.params.id);
  const vehicle = await repo.getVehicle(vehicleId);
  if (!vehicle) {
    res.status(404).json({ error: 'Pojazd nie istnieje.' });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const title = cleanString(body.title, 200);
  const workPerformed = cleanString(body.workPerformed, 4000);
  if (!title || !workPerformed) {
    res.status(400).json({ error: 'Tytuł oraz opis wykonanych prac są wymagane.' });
    return;
  }

  const mileage = Math.round(cleanNumber(body.mileage, 0, 5_000_000, vehicle.mileage));
  const partsUsed = Array.isArray(body.partsUsed)
    ? body.partsUsed.slice(0, 60).map(s => cleanString(s, 180)).filter(Boolean)
    : typeof body.partsUsed === 'string'
    ? body.partsUsed.split(',').map(s => s.trim()).filter(Boolean).slice(0, 60)
    : [];

  const entry: VehicleHistoryEntry = {
    id: `vh-${crypto.randomUUID()}`,
    vehicleId,
    date: cleanString(body.date, 30) || new Date().toISOString().split('T')[0],
    mileage,
    title,
    diagnosis: cleanString(body.diagnosis, 2000) || undefined,
    workPerformed,
    partsUsed,
    recommendations: cleanString(body.recommendations, 1500) || undefined,
    mechanicName: cleanString(body.mechanicName, 120) || req.user!.name,
    totalCost: Math.round(cleanNumber(body.totalCost, 0, 1_000_000, 0) * 100) / 100,
    source: 'reczny',
    createdAt: new Date().toISOString()
  };

  await repo.saveVehicleHistory(entry);
  let updatedVehicle = vehicle;
  if (mileage > vehicle.mileage) {
    updatedVehicle = await repo.saveVehicle({ ...vehicle, mileage });
  }

  res.status(201).json({ entry, vehicle: updatedVehicle });
});

app.delete('/api/vehicles/:id/history/:entryId', requireRole('admin'), async (req, res) => {
  await getRepo().deleteVehicleHistory(param(req.params.entryId));
  res.json({ ok: true });
});

// Online Bookings management
app.get('/api/bookings', async (_req, res) => res.json(await getRepo().listBookings()));

app.patch('/api/bookings/:id', requireRole('admin', 'doradca'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getBooking(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Rezerwacja nie istnieje.' });
    return;
  }
  const allowed = ['nowe', 'potwierdzone', 'przyjete', 'odrzucone'] as const;
  const rawStatus = (req.body as { status?: string })?.status;
  const status = allowed.includes(rawStatus as BookingRequest['status'])
    ? (rawStatus as BookingRequest['status'])
    : existing.status;

  res.json(await repo.saveBooking({ ...existing, status }));
});

app.delete('/api/bookings/:id', requireRole('admin', 'doradca'), async (req, res) => {
  await getRepo().deleteBooking(param(req.params.id));
  res.json({ ok: true });
});

app.post('/api/bookings/:id/convert', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const booking = await repo.getBooking(param(req.params.id));
  if (!booking) {
    res.status(404).json({ error: 'Rezerwacja nie istnieje.' });
    return;
  }

  const customer: Customer = {
    id: `c-${crypto.randomUUID()}`,
    name: booking.customerName,
    phone: booking.phone,
    email: booking.email || '',
    isCompany: false,
    address: '',
    notes: 'Klient z rezerwacji online',
    createdAt: new Date().toISOString().split('T')[0]
  };
  await repo.saveCustomer(customer);

  const parts = booking.vehicleMakeModel.trim().split(/\s+/);
  const vehicle: Vehicle = {
    id: `v-${crypto.randomUUID()}`,
    customerId: customer.id,
    make: parts[0] || 'Pojazd',
    model: parts.slice(1).join(' ') || 'Osobowy',
    year: new Date().getFullYear() - 5,
    vin: '',
    plateNumber: booking.plateNumber || 'BRAK',
    mileage: 0,
    engine: '',
    fuelType: 'Benzyna',
    color: ''
  };
  await repo.saveVehicle(vehicle);

  const now = new Date();
  const orderNumber = await nextOrderNumber(now);

  const order: RepairOrder = {
    id: `ord-${crypto.randomUUID()}`,
    orderNumber,
    trackingCode: generateTrackingCode(),
    customerId: customer.id,
    vehicleId: vehicle.id,
    status: 'nowe',
    priority: 'normalny',
    description: `${booking.serviceType}${booking.notes ? ` — ${booking.notes}` : ''}`,
    customerIssues: [booking.notes || booking.serviceType],
    laborItems: [],
    partItems: [],
    inspection: {
      fuelLevelPercent: 50,
      mileageIn: 0,
      hasKey: true,
      hasRegistrationDoc: true,
      cleanInterior: true,
      damages: [],
      notes: `Rezerwacja online na dzień: ${booking.preferredDate}`
    },
    paymentStatus: 'nieoplacone',
    totalLabor: 0,
    totalParts: 0,
    grandTotal: 0,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
  await repo.saveOrder(order);

  const updatedBooking: BookingRequest = {
    ...booking,
    status: 'przyjete',
    convertedOrderId: order.id
  };
  await repo.saveBooking(updatedBooking);

  await repo.logAudit({
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'BOOKING_CONVERTED',
    details: `Zamieniono rezerwację ${booking.customerName} w zlecenie ${order.orderNumber}`
  });

  res.status(201).json({ customer, vehicle, order, booking: updatedBooking });
});

// Settings
app.get('/api/settings', async (_req, res) => res.json(await getRepo().getSettings()));

app.put('/api/settings', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const current = await repo.getSettings();
  const next = sanitizeSettingsInput((req.body || {}) as Record<string, unknown>, current);
  await audit(req, 'SETTINGS_UPDATED', 'Zmieniono ustawienia warsztatu');
  res.json(await repo.saveSettings(next));
});

// Audit logs & Users (Admin only)
app.get('/api/audit-logs', requireRole('admin'), async (_req, res) => {
  res.json(await getRepo().listAuditLogs(40));
});

app.get('/api/users', requireRole('admin'), async (_req, res) => {
  res.json(await getRepo().listUsers());
});

app.post('/api/users', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const { name, email, password, role } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    role?: string;
  };
  const cleanName = cleanString(name, 120);
  if (!cleanName || !isValidEmail(email)) {
    res.status(400).json({ error: 'Podaj poprawne imię i adres e-mail.' });
    return;
  }
  const passError = validatePasswordStrength(password || '');
  if (passError) {
    res.status(400).json({ error: passError });
    return;
  }
  if (await repo.findUserByEmail(email.trim())) {
    res.status(409).json({ error: 'Użytkownik o tym e-mailu już istnieje.' });
    return;
  }

  const created = await repo.createUser({
    id: `u-${crypto.randomUUID()}`,
    name: cleanName,
    email: email.trim().toLowerCase(),
    passwordHash: hashPassword(password!),
    role: isValidRole(role) ? role : 'doradca',
    createdAt: new Date().toISOString()
  });
  await audit(req, 'USER_CREATED', `Utworzono konto ${created.email} (${created.role})`);
  res.status(201).json(created);
});

// Administrator: reset hasła lub zmiana roli pracownika
app.patch('/api/users/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const id = param(req.params.id);
  const target = await repo.findUserById(id);
  if (!target) {
    res.status(404).json({ error: 'Konto nie istnieje.' });
    return;
  }
  const { password, role } = (req.body || {}) as { password?: string; role?: string };
  if (password !== undefined) {
    const passError = validatePasswordStrength(password);
    if (passError) {
      res.status(400).json({ error: passError });
      return;
    }
    await repo.updateUserPassword(id, hashPassword(password));
    await audit(req, 'USER_PASSWORD_RESET', `Zresetowano hasło konta ${target.email}`);
  }
  if (role !== undefined) {
    if (!isValidRole(role)) {
      res.status(400).json({ error: 'Nieprawidłowa rola.' });
      return;
    }
    if (id === req.user!.userId && role !== 'admin') {
      res.status(400).json({ error: 'Nie możesz odebrać uprawnień administratora samemu sobie.' });
      return;
    }
    if (role !== target.role) {
      await repo.updateUserRole(id, role);
      await audit(req, 'USER_ROLE_CHANGED', `Konto ${target.email}: ${target.role} → ${role}`);
    }
  }
  const updated = await repo.findUserById(id);
  res.json({ id: updated!.id, name: updated!.name, email: updated!.email, role: updated!.role, createdAt: updated!.created_at });
});

app.delete('/api/users/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
  const id = param(req.params.id);
  if (id === req.user!.userId) {
    res.status(400).json({ error: 'Nie możesz usunąć aktualnie zalogowanego konta.' });
    return;
  }
  const target = await getRepo().findUserById(id);
  await getRepo().deleteUser(id);
  if (target) await audit(req, 'USER_DELETED', `Usunięto konto ${target.email}`);
  res.json({ ok: true });
});

// Customers CRUD
app.get('/api/customers', async (_req, res) => res.json(await getRepo().listCustomers()));

app.post('/api/customers', requireRole('admin', 'doradca'), async (req, res) => {
  const sanitized = sanitizeCustomerInput((req.body || {}) as Record<string, unknown>);
  const customer: Customer = {
    ...sanitized,
    id: `c-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString().split('T')[0]
  };
  res.status(201).json(await getRepo().saveCustomer(customer));
});

app.patch('/api/customers/:id', requireRole('admin', 'doradca'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getCustomer(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Klient nie istnieje.' });
    return;
  }
  const sanitized = sanitizeCustomerInput((req.body || {}) as Record<string, unknown>, existing);
  res.json(await repo.saveCustomer({ ...existing, ...sanitized, id: existing.id }));
});

app.delete('/api/customers/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const id = param(req.params.id);
  const [vehicles, orders] = await Promise.all([repo.listVehicles(), repo.listOrders()]);
  if (vehicles.some(v => v.customerId === id) || orders.some(o => o.customerId === id)) {
    res.status(409).json({ error: 'Nie można usunąć klienta, który ma przypisane pojazdy lub zlecenia.' });
    return;
  }
  await repo.deleteCustomer(id);
  await audit(req, 'CUSTOMER_DELETED', `Usunięto klienta ${id}`);
  res.json({ ok: true });
});

// Vehicles CRUD
app.get('/api/vehicles', async (_req, res) => res.json(await getRepo().listVehicles()));

app.post('/api/vehicles', requireRole('admin', 'doradca'), async (req, res) => {
  const sanitized = sanitizeVehicleInput((req.body || {}) as Record<string, unknown>);
  const vehicle: Vehicle = { ...sanitized, id: `v-${crypto.randomUUID()}` };
  res.status(201).json(await getRepo().saveVehicle(vehicle));
});

app.patch('/api/vehicles/:id', requireRole('admin', 'doradca'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getVehicle(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Pojazd nie istnieje.' });
    return;
  }
  const sanitized = sanitizeVehicleInput((req.body || {}) as Record<string, unknown>, existing);
  res.json(await repo.saveVehicle({ ...existing, ...sanitized, id: existing.id }));
});

app.delete('/api/vehicles/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const id = param(req.params.id);
  if ((await repo.listOrders()).some(o => o.vehicleId === id)) {
    res.status(409).json({ error: 'Nie można usunąć pojazdu, który ma zlecenia naprawy.' });
    return;
  }
  await repo.deleteVehicle(id);
  await audit(req, 'VEHICLE_DELETED', `Usunięto pojazd ${id}`);
  res.json({ ok: true });
});

// Mechanics CRUD
app.get('/api/mechanics', async (_req, res) => res.json(await getRepo().listMechanics()));

app.post('/api/mechanics', requireRole('admin', 'doradca'), async (req, res) => {
  const sanitized = sanitizeMechanicInput((req.body || {}) as Record<string, unknown>);
  const mechanic: Mechanic = { ...sanitized, id: `m-${crypto.randomUUID()}` };
  res.status(201).json(await getRepo().saveMechanic(mechanic));
});

app.patch('/api/mechanics/:id', requireRole('admin', 'doradca'), async (req, res) => {
  const repo = getRepo();
  const id = param(req.params.id);
  const existing = (await repo.listMechanics()).find(m => m.id === id);
  if (!existing) {
    res.status(404).json({ error: 'Mechanik nie istnieje.' });
    return;
  }
  const body = (req.body || {}) as Record<string, unknown>;
  const sanitized = sanitizeMechanicInput({ ...existing, ...body });
  res.json(await repo.saveMechanic({ ...sanitized, id }));
});

app.delete('/api/mechanics/:id', requireRole('admin'), async (req, res) => {
  await getRepo().deleteMechanic(param(req.params.id));
  res.json({ ok: true });
});

// Bays CRUD
app.get('/api/bays', async (_req, res) => res.json(await getRepo().listBays()));

app.patch('/api/bays/:id', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getBay(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Stanowisko nie istnieje.' });
    return;
  }
  const updated = sanitizeBayPatch((req.body || {}) as Record<string, unknown>, existing);
  res.json(await repo.saveBay(updated));
});

const BAY_TYPES: RepairBay['type'][] = ['podnosnik_kolumnowy', 'podnosnik_nozycowy', 'diagnostyka', 'geometria', 'elektryka'];

app.post('/api/bays', requireRole('admin'), async (req: AuthedRequest, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const name = cleanString(body.name, 100);
  if (!name) {
    res.status(400).json({ error: 'Podaj nazwę stanowiska.' });
    return;
  }
  const type = BAY_TYPES.includes(body.type as RepairBay['type']) ? (body.type as RepairBay['type']) : 'podnosnik_kolumnowy';
  const bay = await getRepo().saveBay({ id: `bay-${crypto.randomUUID()}`, name, type, status: 'wolne' });
  await audit(req, 'BAY_CREATED', `Dodano stanowisko ${name}`);
  res.status(201).json(bay);
});

app.delete('/api/bays/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const id = param(req.params.id);
  const bay = await repo.getBay(id);
  if (!bay) {
    res.status(404).json({ error: 'Stanowisko nie istnieje.' });
    return;
  }
  const inUse = (await repo.listOrders()).some(o => o.repairBayId === id && o.status !== 'zakonczone');
  if (bay.currentOrderId || inUse) {
    res.status(409).json({ error: 'Na stanowisku jest auto. Najpierw zakończ lub przenieś zlecenie.' });
    return;
  }
  await repo.deleteBay(id);
  await audit(req, 'BAY_DELETED', `Usunięto stanowisko ${bay.name}`);
  res.json({ ok: true });
});

// Inventory CRUD
app.get('/api/inventory', async (_req, res) => res.json(await getRepo().listInventory()));

app.post('/api/inventory', requireRole('admin', 'doradca'), async (req, res) => {
  const sanitized = sanitizeInventoryInput((req.body || {}) as Record<string, unknown>);
  const item: InventoryItem = { ...sanitized, id: `part-${crypto.randomUUID()}` };
  res.status(201).json(await getRepo().saveInventoryItem(item));
});

app.patch('/api/inventory/:id', requireRole('admin', 'doradca'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getInventoryItem(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Część nie istnieje.' });
    return;
  }
  const sanitized = sanitizeInventoryInput((req.body || {}) as Record<string, unknown>, existing);
  res.json(await repo.saveInventoryItem({ ...existing, ...sanitized, id: existing.id }));
});

app.post('/api/inventory/:id/adjust', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
  const repo = getRepo();
  const existing = await repo.getInventoryItem(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Część nie istnieje.' });
    return;
  }
  const delta = Math.round(cleanNumber((req.body as { delta?: unknown })?.delta, -10_000, 10_000, 0));
  const updated: InventoryItem = {
    ...existing,
    stockQuantity: Math.max(0, existing.stockQuantity + delta)
  };
  res.json(await repo.saveInventoryItem(updated));
});

// Orders CRUD
app.get('/api/orders', async (_req, res) => res.json(await getRepo().listOrders()));

app.post('/api/orders', requireRole('admin', 'doradca'), async (req, res) => {
  const repo = getRepo();
  const body = (req.body || {}) as Record<string, unknown>;
  const customerId = cleanString(body.customerId, 80);
  const vehicleId = cleanString(body.vehicleId, 80);
  const [cust, veh] = await Promise.all([repo.getCustomer(customerId), repo.getVehicle(vehicleId)]);
  if (!cust || !veh) {
    res.status(400).json({ error: 'Wybrany klient lub pojazd nie istnieje.' });
    return;
  }

  const now = new Date();
  const orderNumber = await nextOrderNumber(now);

  const patch = sanitizeOrderPatch(body);
  const laborItems = sanitizeLaborItems(body.laborItems);
  const partItems = sanitizePartItems(body.partItems);
  const totalLabor = Math.round(laborItems.reduce((s, i) => s + i.total, 0) * 100) / 100;
  const totalParts = Math.round(partItems.reduce((s, i) => s + i.total, 0) * 100) / 100;

  const order: RepairOrder = {
    id: `ord-${crypto.randomUUID()}`,
    orderNumber,
    trackingCode: generateTrackingCode(),
    customerId,
    vehicleId,
    status: (patch.status as RepairOrder['status']) || 'nowe',
    priority: (patch.priority as RepairOrder['priority']) || 'normalny',
    repairBayId: patch.repairBayId as string | undefined,
    assignedMechanicId: patch.assignedMechanicId as string | undefined,
    description: (patch.description as string) || 'Przegląd i diagnostyka pojazdu',
    customerIssues: (patch.customerIssues as string[]) || ['Standardowy przegląd serwisowy'],
    diagnosis: patch.diagnosis as string | undefined,
    workPerformed: patch.workPerformed as string | undefined,
    recommendations: patch.recommendations as string | undefined,
    laborItems,
    partItems,
    inspection: sanitizeInspection(body.inspection),
    estimatedCompletionDate: patch.estimatedCompletionDate as string | undefined,
    paymentStatus: (patch.paymentStatus as RepairOrder['paymentStatus']) || 'nieoplacone',
    paymentMethod: patch.paymentMethod as RepairOrder['paymentMethod'] | undefined,
    totalLabor,
    totalParts,
    grandTotal: Math.round((totalLabor + totalParts) * 100) / 100,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };

  await repo.saveOrder(order);
  const inventory = await syncStockForParts([], order.partItems);

  if (order.repairBayId) {
    const bay = await repo.getBay(order.repairBayId);
    if (bay) {
      await repo.saveBay({ ...bay, status: 'zajete', currentOrderId: order.id });
    }
  }

  res.status(201).json({ order, bays: await repo.listBays(), inventory });
});

app.patch('/api/orders/:id', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const existing = await repo.getOrder(param(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Zlecenie nie istnieje.' });
    return;
  }

  const patch = sanitizeOrderPatch((req.body || {}) as Record<string, unknown>, existing);
  if (req.user!.role === 'mechanik') {
    // Rozliczenia z klientem należą do doradcy / administratora
    delete patch.paymentStatus;
    delete patch.paymentMethod;
  }
  const laborItems = (patch.laborItems as RepairOrder['laborItems'] | undefined) ?? existing.laborItems;
  const partItems = (patch.partItems as RepairOrder['partItems'] | undefined) ?? existing.partItems;
  const totalLabor = Math.round(laborItems.reduce((s, i) => s + i.total, 0) * 100) / 100;
  const totalParts = Math.round(partItems.reduce((s, i) => s + i.total, 0) * 100) / 100;

  const updated: RepairOrder = {
    ...existing,
    ...(patch as Partial<RepairOrder>),
    id: existing.id,
    orderNumber: existing.orderNumber,
    trackingCode: existing.trackingCode,
    customerId: existing.customerId,
    vehicleId: existing.vehicleId,
    laborItems,
    partItems,
    totalLabor,
    totalParts,
    grandTotal: Math.round((totalLabor + totalParts) * 100) / 100,
    updatedAt: new Date().toISOString()
  };

  // Zmiana kwoty po akceptacji klienta unieważnia akceptację — klient musi zatwierdzić nowy kosztorys.
  if (existing.customerApproved && updated.grandTotal !== existing.grandTotal) {
    updated.customerApproved = false;
    updated.customerApprovedAt = undefined;
  }

  if (updated.status === 'zakonczone' && !updated.completedDate) {
    updated.completedDate = updated.updatedAt;
  }

  if (patch.repairBayId !== undefined && patch.repairBayId !== existing.repairBayId) {
    if (existing.repairBayId) {
      const oldBay = await repo.getBay(existing.repairBayId);
      if (oldBay) await repo.saveBay({ ...oldBay, status: 'wolne', currentOrderId: undefined });
    }
    if (patch.repairBayId) {
      const newBay = await repo.getBay(patch.repairBayId as string);
      if (newBay) await repo.saveBay({ ...newBay, status: 'zajete', currentOrderId: updated.id });
    }
  }

  if (patch.status === 'zakonczone' && updated.repairBayId) {
    const bay = await repo.getBay(updated.repairBayId);
    if (bay && bay.currentOrderId === updated.id) {
      await repo.saveBay({ ...bay, status: 'wolne', currentOrderId: undefined });
    }
  }

  await repo.saveOrder(updated);
  const inventory = patch.partItems ? await syncStockForParts(existing.partItems, updated.partItems) : [];

  if (patch.paymentStatus && patch.paymentStatus !== existing.paymentStatus) {
    await audit(req, 'PAYMENT_STATUS', `Zlecenie ${updated.orderNumber}: płatność ${existing.paymentStatus} → ${updated.paymentStatus}`);
  }

  let savedHistoryEntry: VehicleHistoryEntry | undefined;
  let updatedVehicle: Vehicle | undefined;
  if (updated.status === 'gotowe' || updated.status === 'zakonczone') {
    const [existingEntry, mechanicsList, veh] = await Promise.all([
      repo.findHistoryByOrderId(updated.id),
      repo.listMechanics(),
      repo.getVehicle(updated.vehicleId)
    ]);
    const mechanic = updated.assignedMechanicId
      ? mechanicsList.find(m => m.id === updated.assignedMechanicId)
      : undefined;
    const entry: VehicleHistoryEntry = {
      id: existingEntry?.id || `vh-${crypto.randomUUID()}`,
      vehicleId: updated.vehicleId,
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      date: (updated.completedDate || updated.updatedAt).split('T')[0],
      mileage: updated.inspection?.mileageIn || veh?.mileage || 0,
      title: updated.description.slice(0, 180) || `Zlecenie ${updated.orderNumber}`,
      diagnosis: updated.diagnosis,
      workPerformed:
        updated.workPerformed ||
        updated.laborItems.map(l => l.description).join('; ') ||
        updated.description,
      partsUsed: updated.partItems.map(p => `${p.name} (${p.quantity} szt.)`),
      recommendations: updated.recommendations,
      mechanicName: mechanic?.name,
      totalCost: updated.grandTotal,
      source: 'zlecenie',
      createdAt: existingEntry?.createdAt || new Date().toISOString()
    };
    savedHistoryEntry = await repo.saveVehicleHistory(entry);

    if (veh && entry.mileage > veh.mileage) {
      updatedVehicle = await repo.saveVehicle({ ...veh, mileage: entry.mileage });
    }
  }

  res.json({
    order: updated,
    bays: await repo.listBays(),
    historyEntry: savedHistoryEntry,
    vehicle: updatedVehicle,
    inventory
  });
});

// ==========================================
// ZDJĘCIA Z PROTOKOŁU PRZYJĘCIA
// ==========================================
const MAX_PHOTOS_PER_ORDER = 30;

/** Akceptuje wyłącznie JPEG/PNG/WebP w data URL, z kontrolą sygnatury pliku i rozmiaru. */
function parseImageDataUrl(val: unknown, maxBytes: number): string | null {
  if (typeof val !== 'string') return null;
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(val);
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length === 0 || buf.length > maxBytes) return null;
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf.subarray(0, 4).toString('hex') === '89504e47';
  const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!isJpeg && !isPng && !isWebp) return null;
  return val;
}

app.get('/api/orders/:id/photos', async (req, res) => {
  res.json(await getRepo().listOrderPhotos(param(req.params.id)));
});

app.post('/api/orders/:id/photos', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const orderId = param(req.params.id);
  if (!(await repo.getOrder(orderId))) {
    res.status(404).json({ error: 'Zlecenie nie istnieje.' });
    return;
  }
  const body = (req.body || {}) as Record<string, unknown>;
  const image = parseImageDataUrl(body.image, 2_500_000);
  const thumb = parseImageDataUrl(body.thumb, 120_000);
  if (!image || !thumb) {
    res.status(400).json({ error: 'Nieprawidłowy lub zbyt duży plik zdjęcia (JPEG/PNG/WebP).' });
    return;
  }
  if ((await repo.listOrderPhotos(orderId)).length >= MAX_PHOTOS_PER_ORDER) {
    res.status(400).json({ error: `Maksymalnie ${MAX_PHOTOS_PER_ORDER} zdjęć na zlecenie.` });
    return;
  }
  const photo = await repo.saveOrderPhoto({
    id: `ph-${crypto.randomUUID()}`,
    orderId,
    thumb,
    image,
    caption: cleanString(body.caption, 200) || undefined,
    uploadedBy: req.user!.name,
    createdAt: new Date().toISOString()
  });
  res.status(201).json(photo);
});

app.get('/api/photos/:id', async (req, res) => {
  const photo = await getRepo().getOrderPhotoFull(param(req.params.id));
  if (!photo) {
    res.status(404).json({ error: 'Zdjęcie nie istnieje.' });
    return;
  }
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(photo.image);
  if (!m) {
    res.status(500).json({ error: 'Uszkodzone zdjęcie.' });
    return;
  }
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(Buffer.from(m[2], 'base64'));
});

app.delete('/api/photos/:id', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
  await getRepo().deleteOrderPhoto(param(req.params.id));
  res.json({ ok: true });
});

// Licznik czasu pracy: start / stop. Po zatrzymaniu czas trafia do kosztorysu jako robocizna.
app.post('/api/orders/:id/timer/start', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const order = await repo.getOrder(param(req.params.id));
  if (!order) {
    res.status(404).json({ error: 'Zlecenie nie istnieje.' });
    return;
  }
  if (order.status === 'zakonczone') {
    res.status(400).json({ error: 'Zlecenie jest zakończone.' });
    return;
  }
  if (order.activeTimer) {
    res.status(409).json({ error: `Licznik już działa (${order.activeTimer.userName}).` });
    return;
  }
  const updated: RepairOrder = {
    ...order,
    activeTimer: { startedAt: new Date().toISOString(), userName: req.user!.name },
    updatedAt: new Date().toISOString()
  };
  await repo.saveOrder(updated);
  res.json({ order: updated });
});

app.post('/api/orders/:id/timer/stop', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const order = await repo.getOrder(param(req.params.id));
  if (!order) {
    res.status(404).json({ error: 'Zlecenie nie istnieje.' });
    return;
  }
  if (!order.activeTimer) {
    res.status(409).json({ error: 'Licznik nie jest uruchomiony.' });
    return;
  }
  const settings = await repo.getSettings();
  const endedAt = new Date();
  const ms = Math.max(0, endedAt.getTime() - new Date(order.activeTimer.startedAt).getTime());
  // Zaokrąglenie w górę do 0,1 h (6 min), minimum 0,1 h
  const hours = Math.max(0.1, Math.ceil(ms / 360_000) / 10);
  const rate = settings.defaultHourlyRate || 180;
  const session = {
    id: `ws-${crypto.randomUUID()}`,
    userName: order.activeTimer.userName,
    startedAt: order.activeTimer.startedAt,
    endedAt: endedAt.toISOString(),
    hours
  };
  const laborItems = [
    ...order.laborItems,
    {
      id: `l-${crypto.randomUUID()}`,
      description: `Czas pracy (${session.userName})`,
      hours,
      ratePerHour: rate,
      total: Math.round(hours * rate * 100) / 100
    }
  ];
  const totalLabor = Math.round(laborItems.reduce((s, i) => s + i.total, 0) * 100) / 100;
  const grandTotal = Math.round((totalLabor + order.totalParts) * 100) / 100;
  const updated: RepairOrder = {
    ...order,
    activeTimer: undefined,
    workSessions: [...(order.workSessions || []), session],
    laborItems,
    totalLabor,
    grandTotal,
    // Zmiana kwoty unieważnia akceptację kosztorysu przez klienta
    customerApproved: order.customerApproved && grandTotal === order.grandTotal,
    customerApprovedAt: order.customerApproved && grandTotal === order.grandTotal ? order.customerApprovedAt : undefined,
    updatedAt: endedAt.toISOString()
  };
  await repo.saveOrder(updated);
  res.json({ order: updated, hours });
});

app.delete('/api/orders/:id', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const id = param(req.params.id);
  const existing = await repo.getOrder(id);
  if (existing?.repairBayId) {
    const bay = await repo.getBay(existing.repairBayId);
    if (bay && bay.currentOrderId === existing.id) {
      await repo.saveBay({ ...bay, status: 'wolne', currentOrderId: undefined });
    }
  }
  await repo.deleteOrder(id);
  await repo.deleteOrderPhotosByOrder(id);
  // Niewydane klientowi zlecenie — części wracają na magazyn
  const inventory =
    existing && existing.status !== 'zakonczone' ? await syncStockForParts(existing.partItems, []) : [];
  if (existing) {
    await repo.logAudit({
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'ORDER_DELETED',
      details: `Usunięto zlecenie ${existing.orderNumber}`
    });
  }
  res.json({ ok: true, bays: await repo.listBays(), inventory });
});

// Backup Export / Import / Demo Reset (Admin only)
app.get('/api/export', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  await repo.logAudit({
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action: 'DATA_EXPORTED',
    details: 'Wyeksportowano pełną kopię zapasową bazy JSON'
  });
  res.json(await buildExportPayload(repo));
});

// Automatyczne kopie zapasowe (pliki na serwerze)
app.get('/api/backups', requireRole('admin'), (_req, res) => {
  res.json(listBackups());
});

app.post('/api/backups', requireRole('admin'), async (req: AuthedRequest, res) => {
  const info = await createBackup(getRepo(), 'reczna');
  await audit(req, 'BACKUP_CREATED', `Utworzono kopię ${info.name}`);
  res.status(201).json(info);
});

app.get('/api/backups/:name', requireRole('admin'), async (req: AuthedRequest, res) => {
  const name = param(req.params.name);
  const full = resolveBackupPath(name);
  if (!full) {
    res.status(404).json({ error: 'Kopia nie istnieje.' });
    return;
  }
  await audit(req, 'BACKUP_DOWNLOADED', `Pobrano kopię ${name}`);
  res.download(full, name);
});

app.post('/api/import', requireRole('admin'), async (req: AuthedRequest, res) => {
  const repo = getRepo();
  const data = (req.body || {}) as Record<string, unknown>;
  if (!Array.isArray(data.orders) || !Array.isArray(data.customers) || !Array.isArray(data.vehicles)) {
    res.status(400).json({ error: 'Niepoprawny format pliku kopii zapasowej.' });
    return;
  }
  await createBackup(repo, 'przed-importem');

  for (const rawC of data.customers.slice(0, 5000)) {
    const obj = (rawC && typeof rawC === 'object' ? rawC : {}) as Record<string, unknown>;
    const sanitized = sanitizeCustomerInput(obj);
    await repo.saveCustomer({
      ...sanitized,
      id: cleanString(obj.id, 64) || `c-${crypto.randomUUID()}`,
      createdAt: cleanString(obj.createdAt, 40) || new Date().toISOString().split('T')[0]
    });
  }
  for (const rawV of data.vehicles.slice(0, 5000)) {
    const obj = (rawV && typeof rawV === 'object' ? rawV : {}) as Record<string, unknown>;
    const sanitized = sanitizeVehicleInput(obj);
    await repo.saveVehicle({
      ...sanitized,
      id: cleanString(obj.id, 64) || `v-${crypto.randomUUID()}`
    });
  }
  if (Array.isArray(data.inventory)) {
    for (const rawI of data.inventory.slice(0, 5000)) {
      const obj = (rawI && typeof rawI === 'object' ? rawI : {}) as Record<string, unknown>;
      const sanitized = sanitizeInventoryInput(obj);
      await repo.saveInventoryItem({
        ...sanitized,
        id: cleanString(obj.id, 64) || `part-${crypto.randomUUID()}`
      });
    }
  }
  for (const rawO of data.orders.slice(0, 5000)) {
    const obj = (rawO && typeof rawO === 'object' ? rawO : {}) as Record<string, unknown>;
    const patch = sanitizeOrderPatch(obj);
    const laborItems = sanitizeLaborItems(obj.laborItems);
    const partItems = sanitizePartItems(obj.partItems);
    const totalLabor = Math.round(laborItems.reduce((s, i) => s + i.total, 0) * 100) / 100;
    const totalParts = Math.round(partItems.reduce((s, i) => s + i.total, 0) * 100) / 100;
    await repo.saveOrder({
      id: cleanString(obj.id, 64) || `ord-${crypto.randomUUID()}`,
      orderNumber: cleanString(obj.orderNumber, 40) || `WZ/IMP/${Date.now()}`,
      trackingCode: cleanString(obj.trackingCode, 40) || generateTrackingCode(),
      customerId: cleanString(obj.customerId, 64),
      vehicleId: cleanString(obj.vehicleId, 64),
      status: (patch.status as RepairOrder['status']) || 'nowe',
      priority: (patch.priority as RepairOrder['priority']) || 'normalny',
      repairBayId: patch.repairBayId as string | undefined,
      assignedMechanicId: patch.assignedMechanicId as string | undefined,
      description: (patch.description as string) || '',
      customerIssues: (patch.customerIssues as string[]) || [],
      diagnosis: patch.diagnosis as string | undefined,
      workPerformed: patch.workPerformed as string | undefined,
      recommendations: patch.recommendations as string | undefined,
      laborItems,
      partItems,
      inspection: sanitizeInspection(obj.inspection),
      estimatedCompletionDate: patch.estimatedCompletionDate as string | undefined,
      completedDate: patch.completedDate as string | undefined,
      paymentStatus: (patch.paymentStatus as RepairOrder['paymentStatus']) || 'nieoplacone',
      paymentMethod: patch.paymentMethod as RepairOrder['paymentMethod'] | undefined,
      totalLabor,
      totalParts,
      grandTotal: Math.round((totalLabor + totalParts) * 100) / 100,
      createdAt: cleanString(obj.createdAt, 40) || new Date().toISOString(),
      updatedAt: cleanString(obj.updatedAt, 40) || new Date().toISOString()
    });
  }
  if (Array.isArray(data.mechanics)) {
    for (const rawM of data.mechanics.slice(0, 500)) {
      const obj = (rawM && typeof rawM === 'object' ? rawM : {}) as Record<string, unknown>;
      await repo.saveMechanic({
        ...sanitizeMechanicInput(obj),
        id: cleanString(obj.id, 64) || `m-${crypto.randomUUID()}`
      });
    }
  }
  if (Array.isArray(data.vehicleHistory)) {
    for (const rawH of data.vehicleHistory.slice(0, 20000)) {
      const obj = (rawH && typeof rawH === 'object' ? rawH : {}) as Record<string, unknown>;
      const vehicleId = cleanString(obj.vehicleId, 64);
      const title = cleanString(obj.title, 200);
      if (!vehicleId || !title) continue;
      await repo.saveVehicleHistory({
        id: cleanString(obj.id, 64) || `vh-${crypto.randomUUID()}`,
        vehicleId,
        orderId: cleanString(obj.orderId, 64) || undefined,
        orderNumber: cleanString(obj.orderNumber, 40) || undefined,
        date: cleanString(obj.date, 30) || new Date().toISOString().split('T')[0],
        mileage: Math.round(cleanNumber(obj.mileage, 0, 5_000_000, 0)),
        title,
        diagnosis: cleanString(obj.diagnosis, 2000) || undefined,
        workPerformed: cleanString(obj.workPerformed, 4000) || title,
        partsUsed: Array.isArray(obj.partsUsed) ? obj.partsUsed.slice(0, 60).map(x => cleanString(x, 180)).filter(Boolean) : [],
        recommendations: cleanString(obj.recommendations, 1500) || undefined,
        mechanicName: cleanString(obj.mechanicName, 120) || undefined,
        totalCost: Math.round(cleanNumber(obj.totalCost, 0, 1_000_000, 0) * 100) / 100,
        source: obj.source === 'reczny' ? 'reczny' : 'zlecenie',
        createdAt: cleanString(obj.createdAt, 40) || new Date().toISOString()
      });
    }
  }
  if (Array.isArray(data.reminders)) {
    const reminderStatuses = ['oczekujace', 'wyslane', 'zrealizowane'] as const;
    for (const rawR of data.reminders.slice(0, 20000)) {
      const obj = (rawR && typeof rawR === 'object' ? rawR : {}) as Record<string, unknown>;
      const vehicleId = cleanString(obj.vehicleId, 64);
      const title = cleanString(obj.title, 200);
      const dueDate = cleanString(obj.dueDate, 30);
      if (!vehicleId || !title || !dueDate) continue;
      await repo.saveReminder({
        id: cleanString(obj.id, 64) || `rem-${crypto.randomUUID()}`,
        vehicleId,
        customerId: cleanString(obj.customerId, 64),
        orderId: cleanString(obj.orderId, 64) || undefined,
        title,
        dueDate,
        dueMileage: obj.dueMileage ? Math.round(cleanNumber(obj.dueMileage, 0, 5_000_000, 0)) : undefined,
        notes: cleanString(obj.notes, 600) || undefined,
        status: reminderStatuses.includes(obj.status as ServiceReminder['status'])
          ? (obj.status as ServiceReminder['status'])
          : 'oczekujace',
        sentAt: cleanString(obj.sentAt, 40) || undefined,
        createdAt: cleanString(obj.createdAt, 40) || new Date().toISOString()
      });
    }
  }
  if (data.settings && typeof data.settings === 'object') {
    await repo.saveSettings(sanitizeSettingsInput(data.settings as Record<string, unknown>, await repo.getSettings()));
  }
  await audit(req, 'DATA_IMPORTED', `Zaimportowano kopię zapasową (${data.orders.length} zleceń, ${data.customers.length} klientów)`);

  res.json(await buildExportPayload(repo));
});

app.post('/api/reset-demo', requireRole('admin'), async (req: AuthedRequest, res) => {
  if (!DEMO_RESET_ENABLED) {
    res.status(403).json({ error: 'Reset danych demonstracyjnych jest wyłączony w środowisku produkcyjnym.' });
    return;
  }
  const repo = getRepo();
  await createBackup(repo, 'przed-resetem');
  await repo.resetDemoData();
  await audit(req, 'DEMO_RESET', 'Przywrócono dane demonstracyjne');
  res.json(await buildExportPayload(repo));
});

// Nieznana ścieżka API → JSON 404 (zamiast strony HTML Expressa)
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Nie znaleziono zasobu API.' });
});

// Safe global API error handler
app.use('/api', (err: Error & { status?: number; expose?: boolean }, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ValidationError) {
    res.status(400).json({ error: err.message });
    return;
  }
  // Błędy body-parsera (np. niepoprawny JSON, za duże żądanie)
  if (typeof err.status === 'number' && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({
      error: err.status === 413 ? 'Przesłane dane są zbyt duże.' : 'Niepoprawny format żądania.'
    });
    return;
  }
  // Błędy wewnętrzne (baza danych itp.) — loguj zawsze, nie ujawniaj szczegółów klientowi
  console.error('[API Error]', err);
  res.status(500).json({ error: 'Wystąpił wewnętrzny błąd serwera. Spróbuj ponownie.' });
});

// ==========================================
// SERVE FRONTEND IN PRODUCTION
// ==========================================
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, {
    setHeaders: (res, filePath) => {
      const name = path.basename(filePath);
      if (name === 'sw.js' || name === 'index.html' || name.endsWith('.webmanifest')) {
        // Service worker i powłoka aplikacji zawsze świeże — aktualizacje po wdrożeniu docierają od razu.
        res.setHeader('Cache-Control', 'no-cache');
      } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        // Pliki z hashem w nazwie (Vite) — można cache'ować „na zawsze”.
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

// ==========================================
// BOOTSTRAP DATABASE & START SERVER
// ==========================================
async function start(): Promise<void> {
  const repo = await initDatabase();
  scheduleBackups(repo);

  if (IS_PROD && (await repo.countUsers()) === 0) {
    console.warn(
      SETUP_TOKEN
        ? '[SETUP] Brak kont. Otwórz /panel i utwórz administratora, podając klucz SETUP_TOKEN.'
        : '[SETUP] Brak kont i brak SETUP_TOKEN — ustaw SETUP_TOKEN lub DEFAULT_ADMIN_EMAIL/DEFAULT_ADMIN_PASSWORD, aby móc się zalogować.'
    );
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `🔧 AutoSerwis Pro Server działa na http://localhost:${PORT} (${IS_PROD ? 'PRODUCTION' : 'DEV'} • Baza: ${repo.engine})`
    );
  });

  function shutdown(signal: string): void {
    console.log(`Otrzymano ${signal} — zamykanie serwera i bazy ${repo.engine}...`);
    server.close(() => {
      void closeDatabase().finally(() => process.exit(0));
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[FATAL] Nie udało się uruchomić serwera:', err);
  process.exit(1);
});
