import type {
  BookingRequest,
  Customer,
  InventoryItem,
  Mechanic,
  OrderStatus,
  RepairBay,
  RepairOrder,
  ServiceReminder,
  UserAccount,
  Vehicle,
  VehicleHistoryEntry,
  WorkshopSettings
} from '../types/workshop';

export const APP_VIEWS = [
  'dashboard',
  'orders',
  'calendar',
  'customers',
  'inventory',
  'bays',
  'reports',
  'settings'
] as const;
export type AppView = (typeof APP_VIEWS)[number];

/** Klient i pojazd wybrane z góry w kreatorze przyjęcia. */
export interface NewOrderPreset {
  customerId?: string;
  vehicleId?: string;
}

/** Protokół można aktualizować polami - serwer uzupełnia brakujące z zapisanego zlecenia. */
export type OrderUpdates = Omit<Partial<RepairOrder>, 'inspection'> & {
  inspection?: Partial<RepairOrder['inspection']>;
};

export type NewOrderData = Omit<
  RepairOrder,
  'id' | 'orderNumber' | 'trackingCode' | 'createdAt' | 'updatedAt' | 'totalLabor' | 'totalParts' | 'grandTotal'
>;

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

export interface WorkshopContextType {
  currentUser: UserAccount | null;
  /** Administrator lub doradca: zlecenia, klienci, magazyn i płatności. */
  canManage: boolean;
  isAdmin: boolean;
  authLoading: boolean;
  dataLoading: boolean;
  setCurrentUser: (user: UserAccount | null) => void;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;

  orders: RepairOrder[];
  customers: Customer[];
  vehicles: Vehicle[];
  bays: RepairBay[];
  mechanics: Mechanic[];
  inventory: InventoryItem[];
  bookings: BookingRequest[];
  vehicleHistory: VehicleHistoryEntry[];
  reminders: ServiceReminder[];
  settings: WorkshopSettings;
  /** Czy serwer pozwala na reset do danych demo (wyłączone w produkcji). */
  demoResetEnabled: boolean;

  // Navigation & Modals
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  /** Otwarty kreator przyjęcia (z ewentualnym wyborem klienta/pojazdu) albo null. */
  newOrderPreset: NewOrderPreset | null;
  openNewOrder: (preset?: NewOrderPreset) => void;
  closeNewOrder: () => void;
  printingOrderId: string | null;
  setPrintingOrderId: (id: string | null) => void;
  clientReportOrderId: string | null;
  setClientReportOrderId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  /** Klient do pokazania w widoku "Klienci" (np. po wybraniu z wyszukiwarki). */
  focusedCustomerId: string | null;
  setFocusedCustomerId: (id: string | null) => void;

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, type?: ToastMessage['type']) => void;

  // Actions (async, backed by REST API)
  addOrder: (order: NewOrderData) => Promise<RepairOrder>;
  updateOrder: (id: string, updates: OrderUpdates) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  setOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
  startTimer: (orderId: string) => Promise<void>;
  stopTimer: (orderId: string) => Promise<void>;

  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => Promise<Customer>;
  updateCustomer: (id: string, updates: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;

  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => Promise<Vehicle>;
  updateVehicle: (id: string, updates: Partial<Vehicle>) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;

  updateBay: (id: string, updates: Partial<RepairBay>) => Promise<void>;
  addBay: (data: { name: string; type: RepairBay['type'] }) => Promise<RepairBay>;
  deleteBay: (id: string) => Promise<void>;

  addMechanic: (mechanic: Omit<Mechanic, 'id'>) => Promise<Mechanic>;
  updateMechanic: (id: string, updates: Partial<Mechanic>) => Promise<void>;
  deleteMechanic: (id: string) => Promise<void>;

  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => Promise<InventoryItem>;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;

  updateSettings: (updates: Partial<WorkshopSettings>) => Promise<void>;
  convertBookingToOrder: (bookingId: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  addVehicleHistoryEntry: (
    vehicleId: string,
    entry: {
      date: string;
      mileage: number;
      title: string;
      diagnosis?: string;
      workPerformed: string;
      partsUsed: string;
      recommendations?: string;
      totalCost: number;
    }
  ) => Promise<VehicleHistoryEntry>;
  deleteVehicleHistoryEntry: (vehicleId: string, entryId: string) => Promise<void>;
  addReminder: (data: {
    vehicleId: string;
    orderId?: string;
    title: string;
    dueDate: string;
    dueMileage?: number;
    notes?: string;
  }) => Promise<ServiceReminder>;
  updateReminder: (id: string, updates: Partial<ServiceReminder>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;

  // Lookups
  getCustomer: (id?: string) => Customer | undefined;
  getVehicle: (id?: string) => Vehicle | undefined;
  getMechanic: (id?: string) => Mechanic | undefined;
  getBay: (id?: string) => RepairBay | undefined;

  // Storage Utils
  resetToDemoData: () => Promise<void>;
  exportDataJSON: () => Promise<void>;
  importDataJSON: (jsonStr: string) => Promise<boolean>;
}
