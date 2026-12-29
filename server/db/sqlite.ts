import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SETTINGS } from '../../src/data/defaultSettings.js';
import type {
  BookingRequest,
  Customer,
  InventoryItem,
  Mechanic,
  OrderPhoto,
  RepairBay,
  RepairOrder,
  ServiceReminder,
  UserAccount,
  Vehicle,
  VehicleHistoryEntry,
  WorkshopSettings
} from '../../src/types/workshop.js';
import type { AuditLogEntry, DatabaseConnection, DbUserRow, WorkshopRepository } from './types.js';

type SqlValue = string | number | null;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'doradca',
    token_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vehicles (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL, plate_number TEXT NOT NULL, vin TEXT NOT NULL, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS mechanics (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS bays (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS inventory (id TEXT PRIMARY KEY, sku TEXT NOT NULL, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL,
    tracking_code TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL,
    vehicle_id TEXT NOT NULL,
    status TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, status TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vehicle_history (id TEXT PRIMARY KEY, vehicle_id TEXT NOT NULL, order_id TEXT, date TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reminders (id TEXT PRIMARY KEY, vehicle_id TEXT NOT NULL, due_date TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, actor_email TEXT NOT NULL, actor_role TEXT NOT NULL, action TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS order_photos (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, thumb TEXT NOT NULL, image TEXT NOT NULL, caption TEXT, uploaded_by TEXT NOT NULL, created_at TEXT NOT NULL);

  CREATE INDEX IF NOT EXISTS idx_order_photos_order ON order_photos(order_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders(due_date ASC);
  CREATE INDEX IF NOT EXISTS idx_vehicle_history_vid ON vehicle_history(vehicle_id, date DESC);
  CREATE INDEX IF NOT EXISTS idx_bookings_created ON bookings(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
  CREATE INDEX IF NOT EXISTS idx_orders_vehicle ON orders(vehicle_id);
  CREATE INDEX IF NOT EXISTS idx_vehicles_customer ON vehicles(customer_id);
`;

function openDatabase(): DatabaseSync {
  const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'data', 'workshop.db');
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);

  // Migracja baz utworzonych przed wprowadzeniem unieważniania sesji
  const userColumns = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userColumns.some(c => c.name === 'token_version')) {
    db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;');
  }
  return db;
}

/**
 * Kolekcja dokumentów JSON w tabeli SQLite. `columns` wskazuje pola powielone
 * w osobnych kolumnach na potrzeby indeksów i sortowania.
 */
function collection<T extends { id: string }>(
  db: DatabaseSync,
  table: string,
  columns: (doc: T) => Record<string, SqlValue>,
  orderBy = 'rowid ASC'
) {
  const parse = (row: unknown) => JSON.parse((row as { data: string }).data) as T;
  const find = (where: string, ...params: SqlValue[]): T | undefined => {
    const row = db.prepare(`SELECT data FROM ${table} WHERE ${where}`).get(...params);
    return row ? parse(row) : undefined;
  };
  return {
    find,
    list: async (): Promise<T[]> => db.prepare(`SELECT data FROM ${table} ORDER BY ${orderBy}`).all().map(parse),
    listWhere: async (where: string, ...params: SqlValue[]): Promise<T[]> =>
      db.prepare(`SELECT data FROM ${table} WHERE ${where} ORDER BY ${orderBy}`).all(...params).map(parse),
    get: async (id: string) => find('id = ?', id),
    save: async (doc: T): Promise<T> => {
      const row: Record<string, SqlValue> = { id: doc.id, ...columns(doc), data: JSON.stringify(doc) };
      const names = Object.keys(row);
      // UPSERT zamiast INSERT OR REPLACE: zachowuje kolejność wierszy i nie kasuje
      // po cichu innego rekordu przy konflikcie unikalności.
      db.prepare(
        `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})
         ON CONFLICT(id) DO UPDATE SET ${names.filter(n => n !== 'id').map(n => `${n} = excluded.${n}`).join(', ')}`
      ).run(...Object.values(row));
      return doc;
    },
    remove: async (id: string): Promise<void> => {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
    }
  };
}

export function createSqliteConnection(): DatabaseConnection {
  const db = openDatabase();

  const customers = collection<Customer>(db, 'customers', c => ({ created_at: c.createdAt }), 'created_at DESC');
  const vehicles = collection<Vehicle>(db, 'vehicles', v => ({
    customer_id: v.customerId,
    plate_number: v.plateNumber,
    vin: v.vin
  }));
  const mechanics = collection<Mechanic>(db, 'mechanics', () => ({}));
  const bays = collection<RepairBay>(db, 'bays', () => ({}));
  const inventory = collection<InventoryItem>(db, 'inventory', i => ({ sku: i.sku }));
  const orders = collection<RepairOrder>(
    db,
    'orders',
    o => ({
      order_number: o.orderNumber,
      tracking_code: o.trackingCode,
      customer_id: o.customerId,
      vehicle_id: o.vehicleId,
      status: o.status,
      created_at: o.createdAt,
      updated_at: o.updatedAt
    }),
    'created_at DESC'
  );
  const bookings = collection<BookingRequest>(
    db,
    'bookings',
    b => ({ status: b.status, created_at: b.createdAt }),
    'created_at DESC'
  );
  const history = collection<VehicleHistoryEntry>(
    db,
    'vehicle_history',
    h => ({ vehicle_id: h.vehicleId, order_id: h.orderId ?? null, date: h.date, created_at: h.createdAt }),
    'date DESC, created_at DESC'
  );
  const reminders = collection<ServiceReminder>(
    db,
    'reminders',
    r => ({ vehicle_id: r.vehicleId, due_date: r.dueDate, status: r.status, created_at: r.createdAt }),
    'due_date ASC, created_at DESC'
  );

  const repo: WorkshopRepository = {
    engine: 'SQLite',

    async countUsers() {
      return (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
    },
    async findUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as DbUserRow | undefined;
    },
    async findUserById(id) {
      return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow | undefined;
    },
    async listUsers() {
      return db
        .prepare('SELECT id, name, email, role, created_at AS createdAt FROM users ORDER BY created_at ASC')
        .all() as unknown as UserAccount[];
    },
    async createUser({ passwordHash, ...user }) {
      const account: UserAccount = { ...user, email: user.email.toLowerCase() };
      db.prepare(
        'INSERT INTO users (id, name, email, password_hash, role, token_version, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
      ).run(account.id, account.name, account.email, passwordHash, account.role, account.createdAt);
      return account;
    },
    async updateUserPassword(id, newPasswordHash) {
      const row = db
        .prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ? RETURNING token_version')
        .get(newPasswordHash, id) as { token_version: number } | undefined;
      return row?.token_version ?? 1;
    },
    async updateUserRole(id, role) {
      // Zmiana roli unieważnia sesje — nowe uprawnienia obowiązują od kolejnego logowania
      db.prepare('UPDATE users SET role = ?, token_version = token_version + 1 WHERE id = ?').run(role, id);
    },
    async bumpTokenVersion(id) {
      db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(id);
    },
    async deleteUser(id) {
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    },

    async getSettings() {
      const row = db.prepare("SELECT value FROM settings WHERE key = 'workshop'").get() as { value: string } | undefined;
      return row ? (JSON.parse(row.value) as WorkshopSettings) : DEFAULT_SETTINGS;
    },
    async saveSettings(settings) {
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('workshop', ?)").run(JSON.stringify(settings));
      return settings;
    },

    listCustomers: customers.list,
    getCustomer: customers.get,
    saveCustomer: customers.save,
    deleteCustomer: customers.remove,

    listVehicles: vehicles.list,
    getVehicle: vehicles.get,
    saveVehicle: vehicles.save,
    deleteVehicle: vehicles.remove,

    listMechanics: mechanics.list,
    saveMechanic: mechanics.save,
    deleteMechanic: mechanics.remove,

    listBays: bays.list,
    getBay: bays.get,
    saveBay: bays.save,
    deleteBay: bays.remove,

    listInventory: inventory.list,
    getInventoryItem: inventory.get,
    saveInventoryItem: inventory.save,
    deleteInventoryItem: inventory.remove,

    listOrders: orders.list,
    getOrder: orders.get,
    getOrderByTrackingCode: async code => orders.find('UPPER(tracking_code) = UPPER(?)', code.trim()),
    saveOrder: orders.save,
    deleteOrder: orders.remove,

    listBookings: bookings.list,
    getBooking: bookings.get,
    saveBooking: bookings.save,
    deleteBooking: bookings.remove,

    listAllVehicleHistory: history.list,
    listVehicleHistory: vehicleId => history.listWhere('vehicle_id = ?', vehicleId),
    findHistoryByOrderId: async orderId => history.find('order_id = ?', orderId),
    saveVehicleHistory: history.save,
    deleteVehicleHistory: history.remove,

    listReminders: reminders.list,
    getReminder: reminders.get,
    saveReminder: reminders.save,
    deleteReminder: reminders.remove,

    async listOrderPhotos(orderId) {
      const rows = db
        .prepare(
          `SELECT id, order_id AS orderId, thumb, caption, uploaded_by AS uploadedBy, created_at AS createdAt
           FROM order_photos WHERE order_id = ? ORDER BY created_at ASC`
        )
        .all(orderId) as unknown as Array<Omit<OrderPhoto, 'caption'> & { caption: string | null }>;
      return rows.map(r => ({ ...r, caption: r.caption ?? undefined }));
    },
    async getOrderPhotoFull(id) {
      return db.prepare('SELECT order_id AS orderId, image FROM order_photos WHERE id = ?').get(id) as
        | { orderId: string; image: string }
        | undefined;
    },
    async saveOrderPhoto({ image, ...meta }) {
      db.prepare(
        'INSERT INTO order_photos (id, order_id, thumb, image, caption, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(meta.id, meta.orderId, meta.thumb, image, meta.caption ?? null, meta.uploadedBy, meta.createdAt);
      return meta;
    },
    async deleteOrderPhoto(id) {
      db.prepare('DELETE FROM order_photos WHERE id = ?').run(id);
    },
    async deleteOrderPhotosByOrder(orderId) {
      db.prepare('DELETE FROM order_photos WHERE order_id = ?').run(orderId);
    },

    async logAudit(entry) {
      db.prepare(
        'INSERT INTO audit_logs (id, actor_email, actor_role, action, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        `aud-${crypto.randomUUID()}`,
        entry.actorEmail,
        entry.actorRole,
        entry.action,
        entry.details.slice(0, 400),
        new Date().toISOString()
      );
    },
    async listAuditLogs(limit = 50) {
      return db
        .prepare(
          `SELECT id, actor_email AS actorEmail, actor_role AS actorRole, action, details, created_at AS createdAt
           FROM audit_logs ORDER BY created_at DESC LIMIT ?`
        )
        .all(limit) as unknown as AuditLogEntry[];
    },

    async clearWorkshopData() {
      for (const table of [
        'order_photos',
        'orders',
        'vehicles',
        'customers',
        'bays',
        'mechanics',
        'inventory',
        'vehicle_history',
        'reminders'
      ]) {
        db.exec(`DELETE FROM ${table};`);
      }
    }
  };

  return {
    repo,
    close: async () => {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      db.close();
    }
  };
}
