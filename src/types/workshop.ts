export type FuelType = 'Benzyna' | 'Diesel' | 'LPG' | 'Hybryda' | 'Elektryczny';

export type UserRole = 'admin' | 'doradca' | 'mechanik';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface WorkshopSettings {
  workshopName: string;
  subtitle: string;
  address: string;
  phone: string;
  email: string;
  nip: string;
  regon: string;
  bankAccount: string;
  defaultHourlyRate: number;
  vatRate: number;
  openingHours: string;
  website: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  isCompany: boolean;
  companyName?: string;
  nip?: string;
  address: string;
  notes?: string;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  customerId: string;
  make: string;
  model: string;
  year: number;
  vin: string;
  plateNumber: string;
  mileage: number;
  engine: string;
  fuelType: FuelType;
  color: string;
  notes?: string;
}

export type OrderStatus =
  | 'nowe'           // Nowe przyjęcie
  | 'diagnoza'       // Weryfikacja / Diagnoza
  | 'czesci'         // Oczekiwanie na części
  | 'w_trakcie'      // W naprawie
  | 'kontrola'       // Kontrola jakości / Jazda próbna
  | 'gotowe'         // Gotowe do odbioru
  | 'zakonczone';    // Wydane i rozliczone

export type OrderPriority = 'niski' | 'normalny' | 'wysoki' | 'pilny';

export interface LaborItem {
  id: string;
  description: string;
  hours: number;
  ratePerHour: number;
  total: number;
}

export interface OrderPartItem {
  id: string;
  partId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  status: 'magazyn' | 'zamowione' | 'dostarczone';
}

export interface VehicleDamage {
  id: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  type: 'rysa' | 'wgniecenie' | 'pekniecie' | 'korozja';
  notes: string;
}

export interface InspectionProtocol {
  fuelLevelPercent: number; // 0-100
  mileageIn: number;
  damages: VehicleDamage[];
  hasRegistrationDoc: boolean;
  hasKey: boolean;
  cleanInterior: boolean;
  notes: string;
}

/** Zdjęcie z protokołu przyjęcia (bez pełnej rozdzielczości — ta jest pobierana osobno). */
export interface OrderPhoto {
  id: string;
  orderId: string;
  thumb: string; // data:image/jpeg;base64 — miniatura
  caption?: string;
  uploadedBy: string;
  createdAt: string;
  /** Pełny obraz — tylko w wersji demo; serwer zwraca go osobno. */
  image?: string;
}

/** Zakończony odcinek pracy zmierzony licznikiem czasu. */
export interface WorkSession {
  id: string;
  userName: string;
  startedAt: string;
  endedAt: string;
  hours: number;
}

export interface RepairOrder {
  id: string;
  orderNumber: string;
  trackingCode: string;
  customerApproved?: boolean;
  customerApprovedAt?: string;
  /** Trwający pomiar czasu pracy (licznik start/stop). */
  activeTimer?: { startedAt: string; userName: string };
  workSessions?: WorkSession[];
  vehicleId: string;
  customerId: string;
  status: OrderStatus;
  priority: OrderPriority;
  repairBayId?: string;
  assignedMechanicId?: string;
  description: string;
  customerIssues: string[];
  diagnosis?: string;
  workPerformed?: string;
  recommendations?: string;
  laborItems: LaborItem[];
  partItems: OrderPartItem[];
  inspection: InspectionProtocol;
  estimatedCompletionDate?: string;
  completedDate?: string;
  paymentStatus: 'nieoplacone' | 'czesciowo' | 'oplacone';
  paymentMethod?: 'gotowka' | 'karta' | 'przelew';
  totalLabor: number;
  totalParts: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface RepairBay {
  id: string;
  name: string;
  type: 'podnosnik_kolumnowy' | 'podnosnik_nozycowy' | 'diagnostyka' | 'geometria' | 'elektryka';
  status: 'wolne' | 'zajete' | 'konserwacja';
  currentOrderId?: string;
}

export interface Mechanic {
  id: string;
  name: string;
  role: string;
  phone: string;
  specialization: string;
  color: string;
  avatarUrl?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  oemNumber?: string;
  name: string;
  category: 'Filtry' | 'Oleje i płyny' | 'Układ hamulcowy' | 'Zawieszenie' | 'Silnik' | 'Elektryka' | 'Inne';
  manufacturer: string;
  stockQuantity: number;
  minStock: number;
  purchasePrice: number;
  sellPrice: number;
  unit: string;
  location: string;
}

export interface BookingRequest {
  id: string;
  customerName: string;
  phone: string;
  email?: string;
  vehicleMakeModel: string;
  plateNumber?: string;
  preferredDate: string;
  serviceType: string;
  notes: string;
  status: 'nowe' | 'potwierdzone' | 'przyjete' | 'odrzucone';
  convertedOrderId?: string;
  createdAt: string;
}

export interface VehicleHistoryEntry {
  id: string;
  vehicleId: string;
  orderId?: string;
  orderNumber?: string;
  date: string;
  mileage: number;
  title: string;
  diagnosis?: string;
  workPerformed: string;
  partsUsed: string[];
  recommendations?: string;
  mechanicName?: string;
  totalCost: number;
  source: 'zlecenie' | 'reczny';
  createdAt: string;
}

export interface ServiceReminder {
  id: string;
  vehicleId: string;
  customerId: string;
  orderId?: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  dueMileage?: number;
  notes?: string;
  status: 'oczekujace' | 'wyslane' | 'zrealizowane';
  sentAt?: string;
  createdAt: string;
}
