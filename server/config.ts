import crypto from 'node:crypto';

export const IS_PROD = process.env.NODE_ENV === 'production';

/** Reset do danych demo kasuje całą bazę - w produkcji tylko po jawnym włączeniu. */
export const DEMO_RESET_ENABLED = !IS_PROD || process.env.ALLOW_DEMO_RESET === 'true';

/**
 * Klucz wymagany w produkcji do założenia pierwszego konta administratora,
 * żeby nie mogła tego zrobić dowolna osoba, która pierwsza otworzy stronę.
 */
export const SETUP_TOKEN = process.env.SETUP_TOKEN?.trim() || '';

export function isValidSetupToken(provided: unknown): boolean {
  if (!SETUP_TOKEN || typeof provided !== 'string') return false;
  const a = crypto.createHash('sha256').update(provided.trim()).digest();
  const b = crypto.createHash('sha256').update(SETUP_TOKEN).digest();
  return crypto.timingSafeEqual(a, b);
}
