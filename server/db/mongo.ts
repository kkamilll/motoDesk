import { MongoClient, type Filter, type OptionalUnlessRequiredId, type Sort } from 'mongodb';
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

/** Pole `_id` MongoDB nie powinno trafiać do API. */
const NO_ID = { projection: { _id: 0 } } as const;

function toAccount(row: DbUserRow): UserAccount {
  return { id: row.id, name: row.name, email: row.email, role: row.role, createdAt: row.created_at };
}

export async function createMongoConnection(uri: string): Promise<DatabaseConnection> {
  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
    // Bez tego pola `undefined` zapisywałyby się jako null i wracały do aplikacji jako null
    ignoreUndefined: true
  });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB_NAME || 'motodesk');

  function collection<T extends { id: string }>(name: string, sort: Sort = { _id: 1 }) {
    const col = db.collection<T>(name);
    const find = async (filter: Filter<T>) => ((await col.findOne(filter, NO_ID)) as T | null) ?? undefined;
    return {
      col,
      find,
      listWhere: async (filter: Filter<T>) => (await col.find(filter, NO_ID).sort(sort).toArray()) as unknown as T[],
      list: async () => (await col.find({}, NO_ID).sort(sort).toArray()) as unknown as T[],
      get: (id: string) => find({ id } as Filter<T>),
      save: async (doc: T): Promise<T> => {
        await col.replaceOne({ id: doc.id } as Filter<T>, { ...doc }, { upsert: true });
        return doc;
      },
      insert: async (doc: T): Promise<void> => {
        await col.insertOne({ ...doc } as OptionalUnlessRequiredId<T>);
      },
      remove: async (id: string): Promise<void> => {
        await col.deleteOne({ id } as Filter<T>);
      }
    };
  }

  const users = collection<DbUserRow>('users', { created_at: 1 });
  const customers = collection<Customer>('customers', { createdAt: -1 });
  const vehicles = collection<Vehicle>('vehicles');
  const mechanics = collection<Mechanic>('mechanics');
  const bays = collection<RepairBay>('bays');
  const inventory = collection<InventoryItem>('inventory');
  const orders = collection<RepairOrder>('orders', { createdAt: -1 });
  const bookings = collection<BookingRequest>('bookings', { createdAt: -1 });
  const history = collection<VehicleHistoryEntry>('vehicle_history', { date: -1, createdAt: -1 });
  const reminders = collection<ServiceReminder>('reminders', { dueDate: 1, createdAt: -1 });
  const photos = collection<OrderPhoto & { image: string }>('order_photos', { createdAt: 1 });
  const auditLogs = collection<AuditLogEntry>('audit_logs', { createdAt: -1 });
  const settingsCol = db.collection<{ key: string; value: WorkshopSettings }>('settings');

  await Promise.all([
    users.col.createIndex({ email: 1 }, { unique: true }),
    orders.col.createIndex({ trackingCode: 1 }, { unique: true }),
    orders.col.createIndex({ createdAt: -1 }),
    vehicles.col.createIndex({ customerId: 1 }),
    history.col.createIndex({ vehicleId: 1, date: -1 }),
    reminders.col.createIndex({ dueDate: 1 }),
    bookings.col.createIndex({ createdAt: -1 }),
    auditLogs.col.createIndex({ createdAt: -1 }),
    photos.col.createIndex({ orderId: 1, createdAt: 1 })
  ]);

  const repo: WorkshopRepository = {
    engine: 'MongoDB Atlas',

    countUsers: () => users.col.countDocuments(),
    findUserByEmail: email => users.find({ email: email.toLowerCase() }),
    findUserById: users.get,
    listUsers: async () => (await users.list()).map(toAccount),
    async createUser(user) {
      const row: DbUserRow = {
        id: user.id,
        name: user.name,
        email: user.email.toLowerCase(),
        password_hash: user.passwordHash,
        role: user.role,
        token_version: 1,
        created_at: user.createdAt
      };
      await users.insert(row);
      return toAccount(row);
    },
    async updateUserPassword(id, newPasswordHash) {
      const row = await users.col.findOneAndUpdate(
        { id },
        { $set: { password_hash: newPasswordHash }, $inc: { token_version: 1 } },
        { returnDocument: 'after' }
      );
      return row?.token_version ?? 1;
    },
    async updateUserRole(id, role) {
      // Zmiana roli unieważnia sesje — nowe uprawnienia obowiązują od kolejnego logowania
      await users.col.updateOne({ id }, { $set: { role }, $inc: { token_version: 1 } });
    },
    async bumpTokenVersion(id) {
      await users.col.updateOne({ id }, { $inc: { token_version: 1 } });
    },
    deleteUser: users.remove,

    async getSettings() {
      return (await settingsCol.findOne({ key: 'workshop' }))?.value ?? DEFAULT_SETTINGS;
    },
    async saveSettings(settings) {
      await settingsCol.updateOne({ key: 'workshop' }, { $set: { value: settings } }, { upsert: true });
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
    getOrderByTrackingCode(code) {
      const escaped = code.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return orders.find({ trackingCode: { $regex: `^${escaped}$`, $options: 'i' } });
    },
    saveOrder: orders.save,
    deleteOrder: orders.remove,

    listBookings: bookings.list,
    getBooking: bookings.get,
    saveBooking: bookings.save,
    deleteBooking: bookings.remove,

    listAllVehicleHistory: history.list,
    listVehicleHistory: vehicleId => history.listWhere({ vehicleId }),
    findHistoryByOrderId: orderId => history.find({ orderId }),
    saveVehicleHistory: history.save,
    deleteVehicleHistory: history.remove,

    listReminders: reminders.list,
    getReminder: reminders.get,
    saveReminder: reminders.save,
    deleteReminder: reminders.remove,

    async listOrderPhotos(orderId) {
      return (await photos.col
        .find({ orderId }, { projection: { _id: 0, image: 0 } })
        .sort({ createdAt: 1 })
        .toArray()) as unknown as OrderPhoto[];
    },
    getOrderPhotoFull: photos.get,
    async saveOrderPhoto(photo) {
      await photos.insert(photo);
      const { image: _image, ...meta } = photo;
      return meta;
    },
    deleteOrderPhoto: photos.remove,
    async deleteOrderPhotosByOrder(orderId) {
      await photos.col.deleteMany({ orderId });
    },

    async logAudit(entry) {
      await auditLogs.insert({
        ...entry,
        id: `aud-${crypto.randomUUID()}`,
        details: entry.details.slice(0, 400),
        createdAt: new Date().toISOString()
      });
    },
    async listAuditLogs(limit = 50) {
      return (await auditLogs.col
        .find({}, NO_ID)
        .sort({ createdAt: -1 })
        .limit(limit)
        .toArray()) as unknown as AuditLogEntry[];
    },

    async clearWorkshopData() {
      await Promise.all(
        [photos, orders, vehicles, customers, bays, mechanics, inventory, history, reminders].map(c =>
          (c.col as { deleteMany: (f: object) => Promise<unknown> }).deleteMany({})
        )
      );
    }
  };

  return { repo, close: () => client.close() };
}
