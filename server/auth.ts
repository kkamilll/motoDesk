import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../src/types/workshop.js';
import { IS_PROD } from './config.js';
import type { AuthedRequest, AuthPayload } from './permissions.js';

function resolveJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  const forbidden = new Set([
    'zmien-ten-klucz-na-dlugi-losowy-ciag-znakow-min-32-znaki',
    'zmien-mnie-w-produkcji-super-tajny-klucz',
    'autoserwis-pro-dev-secret-change-in-production',
    'secret',
    'changeme'
  ]);

  if (IS_PROD) {
    if (!envSecret || envSecret.length < 32 || forbidden.has(envSecret)) {
      throw new Error(
        '[SECURITY] W trybie produkcyjnym wymagany jest silny JWT_SECRET (min. 32 losowe znaki). Zatrzymano uruchamianie.'
      );
    }
    return envSecret;
  }

  return envSecret && envSecret.length >= 16
    ? envSecret
    : crypto.randomBytes(32).toString('hex');
}

const JWT_SECRET = resolveJwtSecret();
const TOKEN_TTL = '12h';

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== 'string') return 'Nieprawidłowe hasło.';
  const minLen = IS_PROD ? 10 : 8;
  if (password.length < minLen) {
    return `Hasło musi mieć co najmniej ${minLen} znaków.`;
  }
  if (password.length > 128) {
    return 'Hasło jest zbyt długie (maks. 128 znaków).';
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'Hasło musi zawierać co najmniej jedną literę oraz jedną cyfrę.';
  }
  return null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derivedKey = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  const keyBuffer = Buffer.from(keyHex, 'hex');
  if (derivedKey.length !== keyBuffer.length) return false;
  return crypto.timingSafeEqual(derivedKey, keyBuffer);
}

const AUTH_COOKIE_NAME = 'motodesk_token';
export const CSRF_HEADER_VALUE = 'MotoDesk';

const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict',
  secure: IS_PROD,
  path: '/'
} as const;

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, { ...AUTH_COOKIE_OPTIONS, maxAge: 12 * 60 * 60 * 1000 });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS);
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TOKEN_TTL,
    issuer: 'motodesk'
  });
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'motodesk'
    }) as AuthPayload;
  } catch {
    return null;
  }
}

export function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

/**
 * CSRF protection for cookie-authenticated mutations.
 * Custom headers cannot be sent cross-origin without explicit CORS preflight approval.
 */
export function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }
  const header = req.get('X-Requested-With');
  if (header !== CSRF_HEADER_VALUE) {
    res.status(403).json({ error: 'Odrzucono żądanie (brak nagłówka zabezpieczającego CSRF).' });
    return;
  }
  next();
}

export function createRequireAuth(
  findUser: (
    id: string
  ) =>
    | Promise<{ id: string; role: UserRole; token_version: number } | undefined>
    | { id: string; role: UserRole; token_version: number }
    | undefined
) {
  return async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractToken(req);
      if (!token) {
        res.status(401).json({ error: 'Wymagane zalogowanie.' });
        return;
      }
      const payload = verifyToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Sesja wygasła. Zaloguj się ponownie.' });
        return;
      }
      const dbUser = await findUser(payload.userId);
      if (!dbUser || dbUser.token_version !== payload.tokenVersion) {
        res.status(401).json({ error: 'Sesja została unieważniona. Zaloguj się ponownie.' });
        return;
      }
      req.user = { ...payload, role: dbUser.role };
      next();
    } catch (err) {
      next(err);
    }
  };
}
