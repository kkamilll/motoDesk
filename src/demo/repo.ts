import type { AuditLogEntry, WorkshopRepository } from '../../server/db/types';
import { DEFAULT_SETTINGS } from '../data/defaultSettings';
import type {
  BookingRequest,
  Customer,
  InventoryItem,
  Mechanic,
  OrderPhoto,
  RepairBay,
  RepairOrder,
  ServiceReminder,
  Vehicle,
  VehicleHistoryEntry,
  WorkshopSettings
} from '../types/workshop';

const STORAGE_KEY = 'motodesk-demo-v1';
const MAX_AUDIT_LOGS = 100;

interface DemoState {
  settings: WorkshopSettings;
  customers: Customer[];
  vehicles: Vehicle[];
  mechanics: Mechanic[];
  bays: RepairBay[];
  inventory: InventoryItem[];
  orders: RepairOrder[];
  bookings: BookingRequest[];
  history: VehicleHistoryEntry[];
  reminders: ServiceReminder[];
  auditLogs: AuditLogEntry[];
}

const emptyState = (): DemoState => ({
  settings: DEFAULT_SETTINGS,
  customers: [],
  vehicles: [],
  mechanics: [],
  bays: [],
  inventory: [],
  orders: [],
  bookings: [],
  history: [],
  reminders: [],
  auditLogs: []
});

let state = emptyState();
/** Zdjęcia są zbyt duże dla localStorage, dlatego znikają po odświeżeniu strony. */
let photos: Array<OrderPhoto & { image: string }> = [];

/** Wczytuje dane zapisane w tej przeglądarce. Zwraca false, gdy ich nie ma lub są uszkodzone. */
export function loadState(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return false;
    state = { ...emptyState(), ...(JSON.parse(saved) as Partial<DemoState>) };
    return true;
  } catch {
    return false;
  }
}

export function saveState(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* tryb prywatny lub brak miejsca — demo działa dalej, ale bez zapisu */
  }
}

type ListKey = Exclude<keyof DemoState, 'settings'>;
type Item<K extends ListKey> = DemoState[K][number];

function collection<K extends ListKey>(key: K, compare?: (a: Item<K>, b: Item<K>) => number) {
  const items = () => state[key] as Array<Item<K>>;
  const replace = (next: Array<Item<K>>) => {
    (state[key] as Array<Item<K>>) = next;
  };
  const list = async () => (compare ? [...items()].sort(compare) : [...items()]);
  return {
    list,
    listWhere: async (test: (x: Item<K>) => boolean) => (await list()).filter(test),
    find: async (test: (x: Item<K>) => boolean) => items().find(test),
    get: async (id: string) => items().find(x => x.id === id),
    save: async (doc: Item<K>) => {
      replace(items().some(x => x.id === doc.id) ? items().map(x => (x.id === doc.id ? doc : x)) : [...items(), doc]);
      return doc;
    },
    remove: async (id: string) => replace(items().filter(x => x.id !== id))
  };
}

const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);

const customers = collection('customers', newestFirst);
const vehicles = collection('vehicles');
const mechanics = collection('mechanics');
const bays = collection('bays');
const inventory = collection('inventory');
const orders = collection('orders', newestFirst);
const bookings = collection('bookings', newestFirst);
const history = collection('history', (a, b) => b.date.localeCompare(a.date) || newestFirst(a, b));
const reminders = collection('reminders', (a, b) => a.dueDate.localeCompare(b.dueDate) || newestFirst(a, b));

/** Ta sama umowa co SQLite i MongoDB, z danymi w przeglądarce. Kont z hasłami w demo nie ma. */
export const demoRepo: Omit<
  WorkshopRepository,
  | 'engine'
  | 'countUsers'
  | 'findUserByEmail'
  | 'findUserById'
  | 'listUsers'
  | 'createUser'
  | 'updateUserPassword'
  | 'updateUserRole'
  | 'bumpTokenVersion'
  | 'deleteUser'
> = {
  getSettings: async () => state.settings,
  saveSettings: async settings => (state.settings = settings),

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
  getOrderByTrackingCode: code => orders.find(o => o.trackingCode.toUpperCase() === code.trim().toUpperCase()),
  saveOrder: orders.save,
  deleteOrder: orders.remove,

  listBookings: bookings.list,
  getBooking: bookings.get,
  saveBooking: bookings.save,
  deleteBooking: bookings.remove,

  listAllVehicleHistory: history.list,
  listVehicleHistory: vehicleId => history.listWhere(h => h.vehicleId === vehicleId),
  findHistoryByOrderId: orderId => history.find(h => h.orderId === orderId),
  saveVehicleHistory: history.save,
  deleteVehicleHistory: history.remove,

  listReminders: reminders.list,
  getReminder: reminders.get,
  saveReminder: reminders.save,
  deleteReminder: reminders.remove,

  listOrderPhotos: async orderId => photos.filter(p => p.orderId === orderId),
  getOrderPhotoFull: async id => photos.find(p => p.id === id),
  saveOrderPhoto: async photo => {
    photos.push(photo);
    return photo;
  },
  deleteOrderPhoto: async id => {
    photos = photos.filter(p => p.id !== id);
  },
  deleteOrderPhotosByOrder: async orderId => {
    photos = photos.filter(p => p.orderId !== orderId);
  },

  logAudit: async entry => {
    const log = { ...entry, id: `aud-${crypto.randomUUID()}`, createdAt: new Date().toISOString() };
    state.auditLogs = [log, ...state.auditLogs].slice(0, MAX_AUDIT_LOGS);
  },
  listAuditLogs: async (limit = 50) => state.auditLogs.slice(0, limit),

  clearWorkshopData: async () => {
    const { settings, bookings: kept, auditLogs } = state;
    state = { ...emptyState(), settings, bookings: kept, auditLogs };
    photos = [];
  }
};
