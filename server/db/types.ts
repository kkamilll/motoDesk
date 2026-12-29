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
} from '../../src/types/workshop.js';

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

  /** Usuwa dane warsztatu (bez kont, ustawień, rezerwacji i dziennika). */
  clearWorkshopData(): Promise<void>;
}

export interface DatabaseConnection {
  repo: WorkshopRepository;
  close: () => Promise<void>;
}
