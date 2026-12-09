import fs from 'node:fs';
import path from 'node:path';
import type { WorkshopRepository } from './db.js';

/** Nazwa pliku kopii — ścisły wzorzec chroni przed path traversal przy pobieraniu. */
const BACKUP_NAME_RE = /^backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}(?:-[a-z0-9-]{1,30})?\.json$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function backupDir(): string {
  return path.resolve(process.env.BACKUP_DIR || path.join(process.cwd(), 'data', 'backups'));
}

function keepCount(): number {
  const n = Number(process.env.BACKUP_KEEP);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 14;
}

export async function buildExportPayload(repo: WorkshopRepository) {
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
  return {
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
    exportedAt: new Date().toISOString()
  };
}

export interface BackupInfo {
  name: string;
  size: number;
  createdAt: string;
}

export function listBackups(): BackupInfo[] {
  const dir = backupDir();
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter(n => BACKUP_NAME_RE.test(n))
    .map(name => {
      const st = fs.statSync(path.join(dir, name));
      return { name, size: st.size, createdAt: st.mtime.toISOString() };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

/** Zwraca bezpieczną ścieżkę pliku kopii albo null, gdy nazwa jest niepoprawna / plik nie istnieje. */
export function resolveBackupPath(name: string): string | null {
  if (!BACKUP_NAME_RE.test(name)) return null;
  const full = path.join(backupDir(), name);
  return fs.existsSync(full) ? full : null;
}

function pruneOldBackups(): void {
  const all = listBackups();
  for (const b of all.slice(keepCount())) {
    try {
      fs.unlinkSync(path.join(backupDir(), b.name));
    } catch {
      // ignore
    }
  }
}

export async function createBackup(repo: WorkshopRepository, label?: string): Promise<BackupInfo> {
  const dir = backupDir();
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  const suffix = label ? `-${label.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30)}` : '';
  const name = `backup-${stamp}${suffix}.json`;
  const payload = await buildExportPayload(repo);
  const tmp = path.join(dir, `${name}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(payload), 'utf8');
  fs.renameSync(tmp, path.join(dir, name)); // zapis atomowy — brak uciętych plików po awarii
  pruneOldBackups();
  const st = fs.statSync(path.join(dir, name));
  return { name, size: st.size, createdAt: st.mtime.toISOString() };
}

/** Kopia przy starcie (jeśli ostatnia ma > 24h) i potem co 24h. Wyłączenie: BACKUP_DISABLED=true. */
export function scheduleBackups(repo: WorkshopRepository): void {
  if (process.env.BACKUP_DISABLED === 'true') return;
  const run = async () => {
    try {
      const b = await createBackup(repo);
      console.log(`[BACKUP] Zapisano kopię ${b.name}`);
    } catch (err) {
      console.error('[BACKUP] Błąd tworzenia kopii:', err);
    }
  };
  const latest = listBackups()[0];
  if (!latest || Date.now() - new Date(latest.createdAt).getTime() > DAY_MS) {
    setTimeout(() => void run(), 60_000).unref();
  }
  setInterval(() => void run(), DAY_MS).unref();
}
