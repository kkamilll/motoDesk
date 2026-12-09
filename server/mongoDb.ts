import { MongoClient, type Db } from 'mongodb';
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
import { shouldSeedDemoData, type DbUserRow, type AuditLogEntry, type WorkshopRepository } from './db.js';

function stripMongoId<T>(doc: (T & { _id?: unknown }) | null): T | undefined {
  if (!doc) return undefined;
  const { _id, ...rest } = doc;
  return rest as T;
}

function stripMongoIds<T>(docs: Array<T & { _id?: unknown }>): T[] {
  return docs.map(({ _id, ...rest }) => rest as T);
}

export async function createMongoRepository(uri: string): Promise<{
  repo: WorkshopRepository;
  close: () => Promise<void>;
}> {
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000
  });
  await client.connect();

  const dbName = process.env.MONGODB_DB_NAME || 'autoserwis_pro';
  const mdb: Db = client.db(dbName);

  // Create indexes safely
  await Promise.all([
    mdb.collection('users').createIndex({ email: 1 }, { unique: true }),
    mdb.collection('orders').createIndex({ trackingCode: 1 }, { unique: true }),
    mdb.collection('orders').createIndex({ createdAt: -1 }),
    mdb.collection('vehicles').createIndex({ customerId: 1 }),
    mdb.collection('vehicle_history').createIndex({ vehicleId: 1, date: -1 }),
    mdb.collection('reminders').createIndex({ dueDate: 1 }),
    mdb.collection('bookings').createIndex({ createdAt: -1 }),
    mdb.collection('audit_logs').createIndex({ createdAt: -1 }),
    mdb.collection('order_photos').createIndex({ orderId: 1, createdAt: 1 })
  ]);

  const seedDemo = async () => {
    await Promise.all([
      mdb.collection('orders').deleteMany({}),
      mdb.collection('order_photos').deleteMany({}),
      mdb.collection('vehicles').deleteMany({}),
      mdb.collection('customers').deleteMany({}),
      mdb.collection('bays').deleteMany({}),
      mdb.collection('mechanics').deleteMany({}),
      mdb.collection('inventory').deleteMany({}),
      mdb.collection('vehicle_history').deleteMany({}),
      mdb.collection('reminders').deleteMany({})
    ]);

    if (INITIAL_CUSTOMERS.length) await mdb.collection('customers').insertMany(INITIAL_CUSTOMERS.map(c => ({ ...c })));
    if (INITIAL_VEHICLES.length) await mdb.collection('vehicles').insertMany(INITIAL_VEHICLES.map(v => ({ ...v })));
    if (INITIAL_MECHANICS.length) await mdb.collection('mechanics').insertMany(INITIAL_MECHANICS.map(m => ({ ...m })));
    if (INITIAL_BAYS.length) await mdb.collection('bays').insertMany(INITIAL_BAYS.map(b => ({ ...b })));
    if (INITIAL_INVENTORY.length) await mdb.collection('inventory').insertMany(INITIAL_INVENTORY.map(i => ({ ...i })));
    if (INITIAL_ORDERS.length) await mdb.collection('orders').insertMany(INITIAL_ORDERS.map(o => ({ ...o })));
    if (INITIAL_VEHICLE_HISTORY.length) await mdb.collection('vehicle_history').insertMany(INITIAL_VEHICLE_HISTORY.map(h => ({ ...h })));
    if (INITIAL_REMINDERS.length) await mdb.collection('reminders').insertMany(INITIAL_REMINDERS.map(r => ({ ...r })));
  };

  // Seed initial settings & optional admin/demo data if empty
  const isProd = process.env.NODE_ENV === 'production';
  const userCount = await mdb.collection('users').countDocuments();
  if (userCount === 0) {
    const envEmail = process.env.DEFAULT_ADMIN_EMAIL?.trim();
    const envPass = process.env.DEFAULT_ADMIN_PASSWORD;
    if (envEmail && envPass && envPass.length >= 10) {
      await mdb.collection('users').insertOne({
        id: 'u-admin',
        name: 'Administrator Warsztatu',
        email: envEmail.toLowerCase(),
        password_hash: hashPassword(envPass),
        role: 'admin',
        token_version: 1,
        created_at: new Date().toISOString()
      });
    } else if (!isProd) {
      await mdb.collection('users').insertOne({
        id: 'u-admin',
        name: 'Właściciel Warsztatu',
        email: 'admin@autoserwis.pl',
        password_hash: hashPassword('admin123'),
        role: 'admin',
        token_version: 1,
        created_at: new Date().toISOString()
      });
    }
  }

  const settingsDoc = await mdb.collection('settings').findOne({ key: 'workshop' });
  if (!settingsDoc) {
    await mdb.collection('settings').insertOne({ key: 'workshop', value: DEFAULT_SETTINGS });
  }

  const [custCnt, ordCnt, bayCnt] = await Promise.all([
    mdb.collection('customers').countDocuments(),
    mdb.collection('orders').countDocuments(),
    mdb.collection('bays').countDocuments()
  ]);
  if (custCnt === 0 && ordCnt === 0 && bayCnt === 0) {
    if (shouldSeedDemoData()) {
      await seedDemo();
    } else if (INITIAL_BAYS.length) {
      // Produkcja: tylko puste stanowiska (bez fikcyjnych klientów i zleceń)
      await mdb.collection('bays').insertMany(INITIAL_BAYS.map(b => ({ id: b.id, name: b.name, type: b.type, status: 'wolne' })));
    }
  }

  const repo: WorkshopRepository = {
    engine: 'MongoDB Atlas',

    // Users
    async countUsers() {
      return mdb.collection('users').countDocuments();
    },
    async findUserByEmail(email: string) {
      const doc = await mdb.collection<DbUserRow>('users').findOne({ email: email.toLowerCase() });
      return stripMongoId(doc);
    },
    async findUserById(id: string) {
      const doc = await mdb.collection<DbUserRow>('users').findOne({ id });
      return stripMongoId(doc);
    },
    async listUsers(): Promise<UserAccount[]> {
      const docs = await mdb.collection<DbUserRow>('users').find().sort({ created_at: 1 }).toArray();
      return docs.map(r => ({
        id: r.id,
        name: r.name,
        email: r.email,
        role: r.role,
        createdAt: r.created_at
      }));
    },
    async createUser(user) {
      await mdb.collection('users').insertOne({
        id: user.id,
        name: user.name,
        email: user.email.toLowerCase(),
        password_hash: user.passwordHash,
        role: user.role,
        token_version: 1,
        created_at: user.createdAt
      });
      return {
        id: user.id,
        name: user.name,
        email: user.email.toLowerCase(),
        role: user.role,
        createdAt: user.createdAt
      };
    },
    async updateUserPassword(id: string, newPasswordHash: string) {
      const res = await mdb.collection<DbUserRow>('users').findOneAndUpdate(
        { id },
        { $set: { password_hash: newPasswordHash }, $inc: { token_version: 1 } },
        { returnDocument: 'after' }
      );
      return res?.token_version ?? 1;
    },
    async updateUserRole(id: string, role: UserRole) {
      await mdb.collection('users').updateOne({ id }, { $set: { role }, $inc: { token_version: 1 } });
    },
    async bumpTokenVersion(id: string) {
      await mdb.collection('users').updateOne({ id }, { $inc: { token_version: 1 } });
    },
    async deleteUser(id: string) {
      await mdb.collection('users').deleteOne({ id });
    },

    // Settings
    async getSettings() {
      const doc = await mdb.collection<{ key: string; value: WorkshopSettings }>('settings').findOne({ key: 'workshop' });
      return doc?.value || DEFAULT_SETTINGS;
    },
    async saveSettings(settings: WorkshopSettings) {
      await mdb.collection('settings').updateOne({ key: 'workshop' }, { $set: { key: 'workshop', value: settings } }, { upsert: true });
      return settings;
    },

    // Customers
    async listCustomers() {
      return stripMongoIds(await mdb.collection<Customer>('customers').find().sort({ createdAt: -1 }).toArray());
    },
    async getCustomer(id: string) {
      return stripMongoId(await mdb.collection<Customer>('customers').findOne({ id }));
    },
    async saveCustomer(c: Customer) {
      await mdb.collection('customers').replaceOne({ id: c.id }, { ...c }, { upsert: true });
      return c;
    },
    async deleteCustomer(id: string) {
      await mdb.collection('customers').deleteOne({ id });
    },

    // Vehicles
    async listVehicles() {
      return stripMongoIds(await mdb.collection<Vehicle>('vehicles').find().toArray());
    },
    async getVehicle(id: string) {
      return stripMongoId(await mdb.collection<Vehicle>('vehicles').findOne({ id }));
    },
    async saveVehicle(v: Vehicle) {
      await mdb.collection('vehicles').replaceOne({ id: v.id }, { ...v }, { upsert: true });
      return v;
    },
    async deleteVehicle(id: string) {
      await mdb.collection('vehicles').deleteOne({ id });
    },

    // Mechanics
    async listMechanics() {
      return stripMongoIds(await mdb.collection<Mechanic>('mechanics').find().toArray());
    },
    async saveMechanic(m: Mechanic) {
      await mdb.collection('mechanics').replaceOne({ id: m.id }, { ...m }, { upsert: true });
      return m;
    },
    async deleteMechanic(id: string) {
      await mdb.collection('mechanics').deleteOne({ id });
    },

    // Bays
    async listBays() {
      return stripMongoIds(await mdb.collection<RepairBay>('bays').find().toArray());
    },
    async getBay(id: string) {
      return stripMongoId(await mdb.collection<RepairBay>('bays').findOne({ id }));
    },
    async saveBay(b: RepairBay) {
      await mdb.collection('bays').replaceOne({ id: b.id }, { ...b }, { upsert: true });
      return b;
    },
    async deleteBay(id: string) {
      await mdb.collection('bays').deleteOne({ id });
    },

    // Inventory
    async listInventory() {
      return stripMongoIds(await mdb.collection<InventoryItem>('inventory').find().toArray());
    },
    async getInventoryItem(id: string) {
      return stripMongoId(await mdb.collection<InventoryItem>('inventory').findOne({ id }));
    },
    async saveInventoryItem(item: InventoryItem) {
      await mdb.collection('inventory').replaceOne({ id: item.id }, { ...item }, { upsert: true });
      return item;
    },
    async deleteInventoryItem(id: string) {
      await mdb.collection('inventory').deleteOne({ id });
    },

    // Orders
    async listOrders() {
      return stripMongoIds(await mdb.collection<RepairOrder>('orders').find().sort({ createdAt: -1 }).toArray());
    },
    async getOrder(id: string) {
      return stripMongoId(await mdb.collection<RepairOrder>('orders').findOne({ id }));
    },
    async getOrderByTrackingCode(code: string) {
      const escaped = code.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const doc = await mdb.collection<RepairOrder>('orders').findOne({
        trackingCode: { $regex: `^${escaped}$`, $options: 'i' }
      });
      return stripMongoId(doc);
    },
    async saveOrder(o: RepairOrder) {
      await mdb.collection('orders').replaceOne({ id: o.id }, { ...o }, { upsert: true });
      return o;
    },
    async deleteOrder(id: string) {
      await mdb.collection('orders').deleteOne({ id });
    },

    // Bookings
    async listBookings() {
      return stripMongoIds(await mdb.collection<BookingRequest>('bookings').find().sort({ createdAt: -1 }).toArray());
    },
    async getBooking(id: string) {
      return stripMongoId(await mdb.collection<BookingRequest>('bookings').findOne({ id }));
    },
    async saveBooking(b: BookingRequest) {
      await mdb.collection('bookings').replaceOne({ id: b.id }, { ...b }, { upsert: true });
      return b;
    },
    async deleteBooking(id: string) {
      await mdb.collection('bookings').deleteOne({ id });
    },

    // Vehicle History
    async listAllVehicleHistory() {
      return stripMongoIds(
        await mdb.collection<VehicleHistoryEntry>('vehicle_history').find().sort({ date: -1, createdAt: -1 }).toArray()
      );
    },
    async listVehicleHistory(vehicleId: string) {
      return stripMongoIds(
        await mdb.collection<VehicleHistoryEntry>('vehicle_history').find({ vehicleId }).sort({ date: -1, createdAt: -1 }).toArray()
      );
    },
    async findHistoryByOrderId(orderId: string) {
      return stripMongoId(await mdb.collection<VehicleHistoryEntry>('vehicle_history').findOne({ orderId }));
    },
    async saveVehicleHistory(entry: VehicleHistoryEntry) {
      await mdb.collection('vehicle_history').replaceOne({ id: entry.id }, { ...entry }, { upsert: true });
      return entry;
    },
    async deleteVehicleHistory(id: string) {
      await mdb.collection('vehicle_history').deleteOne({ id });
    },

    // Reminders
    async listReminders() {
      return stripMongoIds(
        await mdb.collection<ServiceReminder>('reminders').find().sort({ dueDate: 1, createdAt: -1 }).toArray()
      );
    },
    async getReminder(id: string) {
      return stripMongoId(await mdb.collection<ServiceReminder>('reminders').findOne({ id }));
    },
    async saveReminder(r: ServiceReminder) {
      await mdb.collection('reminders').replaceOne({ id: r.id }, { ...r }, { upsert: true });
      return r;
    },
    async deleteReminder(id: string) {
      await mdb.collection('reminders').deleteOne({ id });
    },

    // Order photos
    async listOrderPhotos(orderId: string) {
      return stripMongoIds(
        await mdb
          .collection<OrderPhoto & { image: string }>('order_photos')
          .find({ orderId }, { projection: { image: 0 } })
          .sort({ createdAt: 1 })
          .toArray()
      ) as OrderPhoto[];
    },
    async getOrderPhotoFull(id: string) {
      const doc = await mdb.collection<{ id: string; orderId: string; image: string }>('order_photos').findOne({ id });
      return doc ? { orderId: doc.orderId, image: doc.image } : undefined;
    },
    async saveOrderPhoto(p) {
      await mdb.collection('order_photos').insertOne({ ...p });
      const { image: _image, ...meta } = p;
      return meta;
    },
    async deleteOrderPhoto(id: string) {
      await mdb.collection('order_photos').deleteOne({ id });
    },
    async deleteOrderPhotosByOrder(orderId: string) {
      await mdb.collection('order_photos').deleteMany({ orderId });
    },

    // Audit Logs
    async logAudit(entry) {
      await mdb.collection('audit_logs').insertOne({
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        actorEmail: entry.actorEmail,
        actorRole: entry.actorRole,
        action: entry.action,
        details: entry.details.slice(0, 400),
        createdAt: new Date().toISOString()
      });
    },
    async listAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
      return stripMongoIds(
        await mdb.collection<AuditLogEntry>('audit_logs').find().sort({ createdAt: -1 }).limit(limit).toArray()
      );
    },

    async resetDemoData() {
      await seedDemo();
    }
  };

  return {
    repo,
    close: async () => {
      await client.close();
    }
  };
}
