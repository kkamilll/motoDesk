import { getRepo } from './db/repo.js';
import type { AuthedRequest } from './permissions.js';

export function param(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] || '' : val || '';
}

export async function audit(req: AuthedRequest, action: string, details: string): Promise<void> {
  await getRepo().logAudit({
    actorEmail: req.user?.email || 'system',
    actorRole: req.user?.role || 'system',
    action,
    details
  });
}

/** Akceptuje wyłącznie JPEG/PNG/WebP w data URL, z kontrolą sygnatury pliku i rozmiaru. */
export function parseImageDataUrl(val: unknown, maxBytes: number): string | null {
  if (typeof val !== 'string') return null;
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(val);
  if (!m || (m[1].length * 3) / 4 - 2 > maxBytes) return null;
  let bytes: string;
  try {
    bytes = atob(m[1]);
  } catch {
    return null;
  }
  if (bytes.length > maxBytes) return null;
  const isJpeg = bytes.startsWith('\xff\xd8');
  const isPng = bytes.startsWith('\x89PNG');
  const isWebp = bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP';
  return isJpeg || isPng || isWebp ? val : null;
}
