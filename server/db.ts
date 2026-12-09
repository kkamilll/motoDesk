import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  INITIAL_CUSTOMERS,
  INITIAL_VEHICLES,
  INITIAL_ORDERS,
  INITIAL_BAYS,
  INITIAL_MECHANICS,
  INITIAL_INVENTORY,
  INITIAL_VEHICLE_HISTORY,
  INITIAL_REMINDERS,
  DEFAULT_SETTINGS
} from '../src/data/initialData.js';
import type {
  Customer,
  Vehicle,
  RepairOrder,
  RepairBay,
  Mechanic,
  InventoryItem,
  WorkshopSettings,
  UserAccount,
  UserRole,
  BookingRequest,
  VehicleHistoryEntry,
  ServiceReminder,
  OrderPhoto
} from '../src/types/workshop.js';
import { hashPassword } from './auth.js';
import { createMongoRepository } from './mongoDb.js';

export interface DbUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  token_version: number;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface WorkshopRepository {
  engine: 'SQLite' | 'MongoDB Atlas';
  countUsers(): Promise<number>;
  findUserByEmail(email: string): Promise<DbUserRow | undefined>;
  findUserById(id: string): Promise<DbUserRow | undefined>;
  listUsers(): Promise<UserAccount[]>;
  createUser(user: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    createdAt: string;
  }): Promise<UserAccount>;
  updateUserPassword(id: string, newPasswordHash: string): Promise<number>;
  updateUserRole(id: string, role: UserRole): Promise<void>;
  bumpTokenVersion(id: string): Promise<void>;
  deleteUser(id: string): Promise<void>;

  getSettings(): Promise<WorkshopSettings>;
  saveSettings(settings: WorkshopSettings): Promise<WorkshopSettings>;

  listCustomers(): Promise<Customer[]>;
  getCustomer(id: string): Promise<Customer | undefined>;
  saveCustomer(c: Customer): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;

  listVehicles(): Promise<Vehicle[]>;
  getVehicle(id: string): Promise<Vehicle | undefined>;
  saveVehicle(v: Vehicle): Promise<Vehicle>;
  deleteVehicle(id: string): Promise<void>;

  listMechanics(): Promise<Mechanic[]>;
  saveMechanic(m: Mechanic): Promise<Mechanic>;
  deleteMechanic(id: string): Promise<void>;

  listBays(): Promise<RepairBay[]>;
  getBay(id: string): Promise<RepairBay | undefined>;
  saveBay(b: RepairBay): Promise<RepairBay>;
  deleteBay(id: string): Promise<void>;

  listInventory(): Promise<InventoryItem[]>;
  getInventoryItem(id: string): Promise<InventoryItem | undefined>;
  saveInventoryItem(item: InventoryItem): Promise<InventoryItem>;
  deleteInventoryItem(id: string): Promise<void>;

  listOrders(): Promise<RepairOrder[]>;
  getOrder(id: string): Promise<RepairOrder | undefined>;
  getOrderByTrackingCode(code: string): Promise<RepairOrder | undefined>;
  saveOrder(o: RepairOrder): Promise<RepairOrder>;
  deleteOrder(id: string): Promise<void>;

  listBookings(): Promise<BookingRequest[]>;
  getBooking(id: string): Promise<BookingRequest | undefined>;
  saveBooking(b: BookingRequest): Promise<BookingRequest>;
  deleteBooking(id: string): Promise<void>;

  listAllVehicleHistory(): Promise<VehicleHistoryEntry[]>;
  listVehicleHistory(vehicleId: string): Promise<VehicleHistoryEntry[]>;
  findHistoryByOrderId(orderId: string): Promise<VehicleHistoryEntry | undefined>;
  saveVehicleHistory(entry: VehicleHistoryEntry): Promise<VehicleHistoryEntry>;
  deleteVehicleHistory(id: string): Promise<void>;

  listReminders(): Promise<ServiceReminder[]>;
  getReminder(id: string): Promise<ServiceReminder | undefined>;
  saveReminder(r: ServiceReminder): Promise<ServiceReminder>;
  deleteReminder(id: string): Promise<void>;

  listOrderPhotos(orderId: string): Promise<OrderPhoto[]>;
  getOrderPhotoFull(id: string): Promise<{ orderId: string; image: string } | undefined>;
  saveOrderPhoto(photo: OrderPhoto & { image: string }): Promise<OrderPhoto>;
  deleteOrderPhoto(id: string): Promise<void>;
  deleteOrderPhotosByOrder(orderId: string): Promise<void>;

  logAudit(entry: { actorEmail: string; actorRole: string; action: string; details: string }): Promise<void>;
  listAuditLogs(limit?: number): Promise<AuditLogEntry[]>;

  resetDemoData(): Promise<void>;
}

function createSqliteRepository(): { repo: WorkshopRepository; close: () => Promise<void> } {
  const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'data', 'workshop.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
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
    CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(tracking_code);
    CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_orders_vehicle ON orders(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_vehicles_customer ON vehicles(customer_id);
  `);

  try {
    const cols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
    if (!cols.some(c => c.name === 'token_version')) {
      db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;');
    }
  } catch {
    // ignore
  }

  const seedDemoSync = () => {
    db.exec(
      'DELETE FROM order_photos; DELETE FROM orders; DELETE FROM vehicles; DELETE FROM customers; DELETE FROM bays; DELETE FROM mechanics; DELETE FROM inventory; DELETE FROM vehicle_history; DELETE FROM reminders;'
    );

    const insC = db.prepare('INSERT INTO customers (id, data, created_at) VALUES (?, ?, ?)');
    for (const c of INITIAL_CUSTOMERS) insC.run(c.id, JSON.stringify(c), c.createdAt);

    const insV = db.prepare('INSERT INTO vehicles (id, customer_id, plate_number, vin, data) VALUES (?, ?, ?, ?, ?)');
    for (const v of INITIAL_VEHICLES) insV.run(v.id, v.customerId, v.plateNumber, v.vin, JSON.stringify(v));

    const insM = db.prepare('INSERT INTO mechanics (id, data) VALUES (?, ?)');
    for (const m of INITIAL_MECHANICS) insM.run(m.id, JSON.stringify(m));

    const insB = db.prepare('INSERT INTO bays (id, data) VALUES (?, ?)');
    for (const b of INITIAL_BAYS) insB.run(b.id, JSON.stringify(b));

    const insI = db.prepare('INSERT INTO inventory (id, sku, data) VALUES (?, ?, ?)');
    for (const i of INITIAL_INVENTORY) insI.run(i.id, i.sku, JSON.stringify(i));

    const insO = db.prepare(
      'INSERT INTO orders (id, order_number, tracking_code, customer_id, vehicle_id, status, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const o of INITIAL_ORDERS) {
      insO.run(o.id, o.orderNumber, o.trackingCode, o.customerId, o.vehicleId, o.status, JSON.stringify(o), o.createdAt, o.updatedAt);
    }

    const insH = db.prepare('INSERT INTO vehicle_history (id, vehicle_id, order_id, date, data, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    for (const h of INITIAL_VEHICLE_HISTORY) insH.run(h.id, h.vehicleId, h.orderId || null, h.date, JSON.stringify(h), h.createdAt);

    const insR = db.prepare('INSERT INTO reminders (id, vehicle_id, due_date, status, data, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    for (const r of INITIAL_REMINDERS) insR.run(r.id, r.vehicleId, r.dueDate, r.status, JSON.stringify(r), r.createdAt);
  };

  // Seed initial user, settings, and demo data if empty
  const isProd = process.env.NODE_ENV === 'production';
  const userCnt = (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
  if (userCnt === 0) {
    const envEmail = process.env.DEFAULT_ADMIN_EMAIL?.trim();
    const envPass = process.env.DEFAULT_ADMIN_PASSWORD;
    if (envEmail && envPass && envPass.length >= 10) {
      db.prepare('INSERT INTO users (id, name, email, password_hash, role, token_version, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run(
        'u-admin',
        'Administrator Warsztatu',
        envEmail.toLowerCase(),
        hashPassword(envPass),
        'admin',
        new Date().toISOString()
      );
    } else if (!isProd) {
      db.prepare('INSERT INTO users (id, name, email, password_hash, role, token_version, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run(
        'u-admin',
        'Właściciel Warsztatu',
        'admin@autoserwis.pl',
        hashPassword('admin123'),
        'admin',
        new Date().toISOString()
      );
    }
  }

  const settingsRow = db.prepare('SELECT value FROM settings WHERE key = ?').get('workshop');
  if (!settingsRow) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('workshop', JSON.stringify(DEFAULT_SETTINGS));
  }

  const custCnt = (db.prepare('SELECT COUNT(*) as cnt FROM customers').get() as { cnt: number }).cnt;
  const ordCnt = (db.prepare('SELECT COUNT(*) as cnt FROM orders').get() as { cnt: number }).cnt;
  const bayCnt = (db.prepare('SELECT COUNT(*) as cnt FROM bays').get() as { cnt: number }).cnt;
  if (custCnt === 0 && ordCnt === 0 && bayCnt === 0) {
    if (shouldSeedDemoData()) {
      seedDemoSync();
    } else {
      // Produkcja: tylko puste stanowiska (bez fikcyjnych klientów i zleceń)
      const insB = db.prepare('INSERT INTO bays (id, data) VALUES (?, ?)');
      for (const b of INITIAL_BAYS) {
        insB.run(b.id, JSON.stringify({ id: b.id, name: b.name, type: b.type, status: 'wolne' }));
      }
    }
  }

  const v1Exists = db.prepare('SELECT id FROM vehicles WHERE id = ?').get('v1');
  if (v1Exists) {
    const histCnt = (db.prepare('SELECT COUNT(*) as cnt FROM vehicle_history').get() as { cnt: number }).cnt;
    if (histCnt === 0) {
      const insH = db.prepare('INSERT OR REPLACE INTO vehicle_history (id, vehicle_id, order_id, date, data, created_at) VALUES (?, ?, ?, ?, ?, ?)');
      for (const h of INITIAL_VEHICLE_HISTORY) insH.run(h.id, h.vehicleId, h.orderId || null, h.date, JSON.stringify(h), h.createdAt);
    }
    const remCnt = (db.prepare('SELECT COUNT(*) as cnt FROM reminders').get() as { cnt: number }).cnt;
    if (remCnt === 0) {
      const insR = db.prepare('INSERT OR REPLACE INTO reminders (id, vehicle_id, due_date, status, data, created_at) VALUES (?, ?, ?, ?, ?, ?)');
      for (const r of INITIAL_REMINDERS) insR.run(r.id, r.vehicleId, r.dueDate, r.status, JSON.stringify(r), r.createdAt);
    }
  }

  const repo: WorkshopRepository = {
    engine: 'SQLite',
    async countUsers() {
      return (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
    },
    async findUserByEmail(email: string) {
      return db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as DbUserRow | undefined;
    },
    async findUserById(id: string) {
      return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow | undefined;
    },
    async listUsers() {
      const rows = db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY created_at ASC').all() as Array<{
        id: string;
        name: string;
        email: string;
        role: UserRole;
        created_at: string;
      }>;
      return rows.map(r => ({ id: r.id, name: r.name, email: r.email, role: r.role, createdAt: r.created_at }));
    },
    async createUser(user) {
      db.prepare('INSERT INTO users (id, name, email, password_hash, role, token_version, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)').run(
        user.id,
        user.name,
        user.email.toLowerCase(),
        user.passwordHash,
        user.role,
        user.createdAt
      );
      return { id: user.id, name: user.name, email: user.email.toLowerCase(), role: user.role, createdAt: user.createdAt };
    },
    async updateUserPassword(id: string, newPasswordHash: string) {
      db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(newPasswordHash, id);
      const row = db.prepare('SELECT token_version FROM users WHERE id = ?').get(id) as { token_version: number } | undefined;
      return row?.token_version ?? 1;
    },
    async updateUserRole(id: string, role: UserRole) {
      // Zmiana roli unieważnia sesje — nowe uprawnienia obowiązują od kolejnego logowania
      db.prepare('UPDATE users SET role = ?, token_version = token_version + 1 WHERE id = ?').run(role, id);
    },
    async bumpTokenVersion(id: string) {
      db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(id);
    },
    async deleteUser(id: string) {
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    },

    async getSettings() {
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('workshop') as { value: string } | undefined;
      return row ? (JSON.parse(row.value) as WorkshopSettings) : DEFAULT_SETTINGS;
    },
    async saveSettings(settings: WorkshopSettings) {
      db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('workshop', JSON.stringify(settings));
      return settings;
    },

    async listCustomers() {
      return (db.prepare('SELECT data FROM customers ORDER BY created_at DESC').all() as Array<{ data: string }>).map(
        r => JSON.parse(r.data) as Customer
      );
    },
    async getCustomer(id: string) {
      const row = db.prepare('SELECT data FROM customers WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as Customer) : undefined;
    },
    async saveCustomer(c: Customer) {
      db.prepare('INSERT OR REPLACE INTO customers (id, data, created_at) VALUES (?, ?, ?)').run(c.id, JSON.stringify(c), c.createdAt);
      return c;
    },
    async deleteCustomer(id: string) {
      db.prepare('DELETE FROM customers WHERE id = ?').run(id);
    },

    async listVehicles() {
      return (db.prepare('SELECT data FROM vehicles').all() as Array<{ data: string }>).map(r => JSON.parse(r.data) as Vehicle);
    },
    async getVehicle(id: string) {
      const row = db.prepare('SELECT data FROM vehicles WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as Vehicle) : undefined;
    },
    async saveVehicle(v: Vehicle) {
      db.prepare('INSERT OR REPLACE INTO vehicles (id, customer_id, plate_number, vin, data) VALUES (?, ?, ?, ?, ?)').run(
        v.id,
        v.customerId,
        v.plateNumber,
        v.vin,
        JSON.stringify(v)
      );
      return v;
    },
    async deleteVehicle(id: string) {
      db.prepare('DELETE FROM vehicles WHERE id = ?').run(id);
    },

    async listMechanics() {
      return (db.prepare('SELECT data FROM mechanics').all() as Array<{ data: string }>).map(r => JSON.parse(r.data) as Mechanic);
    },
    async saveMechanic(m: Mechanic) {
      db.prepare('INSERT OR REPLACE INTO mechanics (id, data) VALUES (?, ?)').run(m.id, JSON.stringify(m));
      return m;
    },
    async deleteMechanic(id: string) {
      db.prepare('DELETE FROM mechanics WHERE id = ?').run(id);
    },

    async listBays() {
      return (db.prepare('SELECT data FROM bays').all() as Array<{ data: string }>).map(r => JSON.parse(r.data) as RepairBay);
    },
    async getBay(id: string) {
      const row = db.prepare('SELECT data FROM bays WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as RepairBay) : undefined;
    },
    async saveBay(b: RepairBay) {
      db.prepare('INSERT OR REPLACE INTO bays (id, data) VALUES (?, ?)').run(b.id, JSON.stringify(b));
      return b;
    },
    async deleteBay(id: string) {
      db.prepare('DELETE FROM bays WHERE id = ?').run(id);
    },

    async listInventory() {
      return (db.prepare('SELECT data FROM inventory').all() as Array<{ data: string }>).map(r => JSON.parse(r.data) as InventoryItem);
    },
    async getInventoryItem(id: string) {
      const row = db.prepare('SELECT data FROM inventory WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as InventoryItem) : undefined;
    },
    async saveInventoryItem(item: InventoryItem) {
      db.prepare('INSERT OR REPLACE INTO inventory (id, sku, data) VALUES (?, ?, ?)').run(item.id, item.sku, JSON.stringify(item));
      return item;
    },
    async deleteInventoryItem(id: string) {
      db.prepare('DELETE FROM inventory WHERE id = ?').run(id);
    },

    async listOrders() {
      return (db.prepare('SELECT data FROM orders ORDER BY created_at DESC').all() as Array<{ data: string }>).map(
        r => JSON.parse(r.data) as RepairOrder
      );
    },
    async getOrder(id: string) {
      const row = db.prepare('SELECT data FROM orders WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as RepairOrder) : undefined;
    },
    async getOrderByTrackingCode(code: string) {
      const row = db.prepare('SELECT data FROM orders WHERE UPPER(tracking_code) = UPPER(?)').get(code.trim()) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as RepairOrder) : undefined;
    },
    async saveOrder(o: RepairOrder) {
      db.prepare(
        'INSERT OR REPLACE INTO orders (id, order_number, tracking_code, customer_id, vehicle_id, status, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(o.id, o.orderNumber, o.trackingCode, o.customerId, o.vehicleId, o.status, JSON.stringify(o), o.createdAt, o.updatedAt);
      return o;
    },
    async deleteOrder(id: string) {
      db.prepare('DELETE FROM orders WHERE id = ?').run(id);
    },

    async listBookings() {
      return (db.prepare('SELECT data FROM bookings ORDER BY created_at DESC').all() as Array<{ data: string }>).map(
        r => JSON.parse(r.data) as BookingRequest
      );
    },
    async getBooking(id: string) {
      const row = db.prepare('SELECT data FROM bookings WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as BookingRequest) : undefined;
    },
    async saveBooking(b: BookingRequest) {
      db.prepare('INSERT OR REPLACE INTO bookings (id, status, data, created_at) VALUES (?, ?, ?, ?)').run(
        b.id,
        b.status,
        JSON.stringify(b),
        b.createdAt
      );
      return b;
    },
    async deleteBooking(id: string) {
      db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
    },

    async listAllVehicleHistory() {
      return (db.prepare('SELECT data FROM vehicle_history ORDER BY date DESC, created_at DESC').all() as Array<{ data: string }>).map(
        r => JSON.parse(r.data) as VehicleHistoryEntry
      );
    },
    async listVehicleHistory(vehicleId: string) {
      return (
        db.prepare('SELECT data FROM vehicle_history WHERE vehicle_id = ? ORDER BY date DESC, created_at DESC').all(vehicleId) as Array<{
          data: string;
        }>
      ).map(r => JSON.parse(r.data) as VehicleHistoryEntry);
    },
    async findHistoryByOrderId(orderId: string) {
      const row = db.prepare('SELECT data FROM vehicle_history WHERE order_id = ?').get(orderId) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as VehicleHistoryEntry) : undefined;
    },
    async saveVehicleHistory(entry: VehicleHistoryEntry) {
      db.prepare('INSERT OR REPLACE INTO vehicle_history (id, vehicle_id, order_id, date, data, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        entry.id,
        entry.vehicleId,
        entry.orderId || null,
        entry.date,
        JSON.stringify(entry),
        entry.createdAt
      );
      return entry;
    },
    async deleteVehicleHistory(id: string) {
      db.prepare('DELETE FROM vehicle_history WHERE id = ?').run(id);
    },

    async listReminders() {
      return (db.prepare('SELECT data FROM reminders ORDER BY due_date ASC, created_at DESC').all() as Array<{ data: string }>).map(
        r => JSON.parse(r.data) as ServiceReminder
      );
    },
    async getReminder(id: string) {
      const row = db.prepare('SELECT data FROM reminders WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? (JSON.parse(row.data) as ServiceReminder) : undefined;
    },
    async saveReminder(r: ServiceReminder) {
      db.prepare('INSERT OR REPLACE INTO reminders (id, vehicle_id, due_date, status, data, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        r.id,
        r.vehicleId,
        r.dueDate,
        r.status,
        JSON.stringify(r),
        r.createdAt
      );
      return r;
    },
    async deleteReminder(id: string) {
      db.prepare('DELETE FROM reminders WHERE id = ?').run(id);
    },

    async listOrderPhotos(orderId: string) {
      const rows = db
        .prepare('SELECT id, order_id, thumb, caption, uploaded_by, created_at FROM order_photos WHERE order_id = ? ORDER BY created_at ASC')
        .all(orderId) as Array<{ id: string; order_id: string; thumb: string; caption: string | null; uploaded_by: string; created_at: string }>;
      return rows.map(r => ({
        id: r.id,
        orderId: r.order_id,
        thumb: r.thumb,
        caption: r.caption || undefined,
        uploadedBy: r.uploaded_by,
        createdAt: r.created_at
      }));
    },
    async getOrderPhotoFull(id: string) {
      const row = db.prepare('SELECT order_id, image FROM order_photos WHERE id = ?').get(id) as
        | { order_id: string; image: string }
        | undefined;
      return row ? { orderId: row.order_id, image: row.image } : undefined;
    },
    async saveOrderPhoto(p) {
      db.prepare(
        'INSERT INTO order_photos (id, order_id, thumb, image, caption, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(p.id, p.orderId, p.thumb, p.image, p.caption || null, p.uploadedBy, p.createdAt);
      const { image: _image, ...meta } = p;
      return meta;
    },
    async deleteOrderPhoto(id: string) {
      db.prepare('DELETE FROM order_photos WHERE id = ?').run(id);
    },
    async deleteOrderPhotosByOrder(orderId: string) {
      db.prepare('DELETE FROM order_photos WHERE order_id = ?').run(orderId);
    },

    async logAudit(entry) {
      db.prepare('INSERT INTO audit_logs (id, actor_email, actor_role, action, details, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        entry.actorEmail,
        entry.actorRole,
        entry.action,
        entry.details.slice(0, 400),
        new Date().toISOString()
      );
    },
    async listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
      const rows = db
        .prepare('SELECT id, actor_email, actor_role, action, details, created_at FROM audit_logs ORDER BY created_at DESC LIMIT ?')
        .all(limit) as Array<{
        id: string;
        actor_email: string;
        actor_role: string;
        action: string;
        details: string;
        created_at: string;
      }>;
      return rows.map(r => ({
        id: r.id,
        actorEmail: r.actor_email,
        actorRole: r.actor_role,
        action: r.action,
        details: r.details,
        createdAt: r.created_at
      }));
    },

    async resetDemoData() {
      seedDemoSync();
    }
  };

  return {
    repo,
    close: async () => {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        db.close();
      } catch {
        // ignore
      }
    }
  };
}

/**
 * Dane demonstracyjne (fikcyjni klienci, zlecenia) trafiają do pustej bazy tylko lokalnie.
 * W produkcji — wyłącznie po jawnym ustawieniu SEED_DEMO_DATA=true.
 */
export function shouldSeedDemoData(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO_DATA === 'true';
}

let activeRepo: WorkshopRepository | null = null;
let closeActiveDb: (() => Promise<void>) | null = null;

export async function initDatabase(): Promise<WorkshopRepository> {
  if (activeRepo) return activeRepo;

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    const mongo = await createMongoRepository(mongoUri);
    activeRepo = mongo.repo;
    closeActiveDb = mongo.close;
  } else {
    const sqlite = createSqliteRepository();
    activeRepo = sqlite.repo;
    closeActiveDb = sqlite.close;
  }

  return activeRepo;
}

export function getRepo(): WorkshopRepository {
  if (!activeRepo) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return activeRepo;
}

export async function closeDatabase(): Promise<void> {
  if (closeActiveDb) {
    await closeActiveDb();
    closeActiveDb = null;
    activeRepo = null;
  }
}
