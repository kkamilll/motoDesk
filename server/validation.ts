import type {
  Customer,
  Vehicle,
  FuelType,
  OrderStatus,
  OrderPriority,
  LaborItem,
  OrderPartItem,
  InspectionProtocol,
  VehicleDamage,
  RepairBay,
  RepairOrder,
  Mechanic,
  InventoryItem,
  WorkshopSettings,
  UserRole
} from '../src/types/workshop.js';
import { ValidationError } from './errors.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FUEL_TYPES: FuelType[] = ['Benzyna', 'Diesel', 'LPG', 'Hybryda', 'Elektryczny'];
const ORDER_STATUSES: OrderStatus[] = ['nowe', 'diagnoza', 'czesci', 'w_trakcie', 'kontrola', 'gotowe', 'zakonczone'];
const ORDER_PRIORITIES: OrderPriority[] = ['niski', 'normalny', 'wysoki', 'pilny'];
const PAYMENT_STATUSES = ['nieoplacone', 'czesciowo', 'oplacone'] as const;
const PAYMENT_METHODS = ['gotowka', 'karta', 'przelew'] as const;
const PART_STATUSES = ['magazyn', 'zamowione', 'dostarczone'] as const;
const DAMAGE_TYPES = ['rysa', 'wgniecenie', 'pekniecie', 'korozja'] as const;
const INVENTORY_CATEGORIES: InventoryItem['category'][] = [
  'Filtry',
  'Oleje i płyny',
  'Układ hamulcowy',
  'Zawieszenie',
  'Silnik',
  'Elektryka',
  'Inne'
];
const USER_ROLES: UserRole[] = ['admin', 'doradca', 'mechanik'];

export function cleanString(val: unknown, maxLen = 250): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function cleanNumber(val: unknown, min = 0, max = 10_000_000, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Data (RRRR-MM-DD, opcjonalnie z godziną) albo '' - zły tekst wywracałby widoki kalendarza. */
export function cleanDate(val: unknown): string {
  const text = cleanString(val, 40);
  return /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2})?)?$/.test(text) && !Number.isNaN(Date.parse(text)) ? text : '';
}

export function isValidEmail(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length <= 160 && EMAIL_RE.test(val.trim());
}

export function isValidRole(val: unknown): val is UserRole {
  return typeof val === 'string' && (USER_ROLES as string[]).includes(val);
}

export function sanitizeCustomerInput(body: Record<string, unknown>, existing?: Customer): Omit<Customer, 'id' | 'createdAt'> {
  const name = body.name !== undefined ? cleanString(body.name, 140) : existing?.name || '';
  const phone = body.phone !== undefined ? cleanString(body.phone, 40) : existing?.phone || '';
  if (!name || !phone) {
    throw new ValidationError('Imię/nazwa oraz numer telefonu klienta są wymagane.');
  }
  const isCompany = body.isCompany !== undefined ? Boolean(body.isCompany) : Boolean(existing?.isCompany);
  return {
    name,
    phone,
    email: body.email !== undefined ? cleanString(body.email, 160) : existing?.email || '',
    isCompany,
    companyName: isCompany
      ? cleanString(body.companyName ?? existing?.companyName ?? name, 160)
      : undefined,
    nip: isCompany ? cleanString(body.nip ?? existing?.nip, 30) || undefined : undefined,
    address: body.address !== undefined ? cleanString(body.address, 240) : existing?.address || '',
    notes: body.notes !== undefined ? cleanString(body.notes, 1000) || undefined : existing?.notes
  };
}

export function sanitizeVehicleInput(body: Record<string, unknown>, existing?: Vehicle): Omit<Vehicle, 'id'> {
  const customerId = body.customerId !== undefined ? cleanString(body.customerId, 80) : existing?.customerId || '';
  const make = body.make !== undefined ? cleanString(body.make, 80) : existing?.make || '';
  const model = body.model !== undefined ? cleanString(body.model, 80) : existing?.model || '';
  const plateNumber = body.plateNumber !== undefined ? cleanString(body.plateNumber, 24).toUpperCase() : existing?.plateNumber || '';

  if (!customerId || !make || !model || !plateNumber) {
    throw new ValidationError('Klient, marka, model i numer rejestracyjny są wymagane.');
  }

  const rawFuel = body.fuelType !== undefined ? body.fuelType : existing?.fuelType;
  const fuelType: FuelType = FUEL_TYPES.includes(rawFuel as FuelType) ? (rawFuel as FuelType) : 'Benzyna';

  return {
    customerId,
    make,
    model,
    year: Math.round(cleanNumber(body.year ?? existing?.year ?? 2020, 1950, 2100, 2020)),
    vin: cleanString(body.vin ?? existing?.vin, 32).toUpperCase(),
    plateNumber,
    mileage: Math.round(cleanNumber(body.mileage ?? existing?.mileage ?? 0, 0, 5_000_000, 0)),
    engine: cleanString(body.engine ?? existing?.engine, 100),
    fuelType,
    color: cleanString(body.color ?? existing?.color, 60),
    notes: body.notes !== undefined ? cleanString(body.notes, 1000) || undefined : existing?.notes
  };
}

export function sanitizeLaborItems(raw: unknown): LaborItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 100).map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const hours = cleanNumber(obj.hours, 0, 500, 1);
    const ratePerHour = cleanNumber(obj.ratePerHour, 0, 50_000, 180);
    return {
      id: cleanString(obj.id, 64) || `l-${Date.now()}-${idx}`,
      description: cleanString(obj.description, 240) || 'Usługa serwisowa',
      hours,
      ratePerHour,
      total: round2(hours * ratePerHour)
    };
  });
}

export function sanitizePartItems(raw: unknown): OrderPartItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 150).map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const quantity = cleanNumber(obj.quantity, 0.01, 10_000, 1);
    const unitPrice = cleanNumber(obj.unitPrice, 0, 1_000_000, 0);
    const status = PART_STATUSES.includes(obj.status as OrderPartItem['status'])
      ? (obj.status as OrderPartItem['status'])
      : 'magazyn';
    return {
      id: cleanString(obj.id, 64) || `p-${Date.now()}-${idx}`,
      partId: cleanString(obj.partId, 64) || undefined,
      name: cleanString(obj.name, 240) || 'Część',
      quantity,
      unitPrice,
      total: round2(quantity * unitPrice),
      status
    };
  });
}

export function sanitizeInspection(raw: unknown, fallback?: InspectionProtocol): InspectionProtocol {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const damagesRaw = Array.isArray(obj.damages) ? obj.damages : fallback?.damages || [];
  const damages: VehicleDamage[] = damagesRaw.slice(0, 80).map((d, idx) => {
    const dm = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
    const type = DAMAGE_TYPES.includes(dm.type as VehicleDamage['type'])
      ? (dm.type as VehicleDamage['type'])
      : 'rysa';
    return {
      id: cleanString(dm.id, 64) || `dmg-${Date.now()}-${idx}`,
      x: Math.round(cleanNumber(dm.x, 0, 100, 50)),
      y: Math.round(cleanNumber(dm.y, 0, 100, 50)),
      type,
      notes: cleanString(dm.notes, 300)
    };
  });

  return {
    fuelLevelPercent: Math.round(cleanNumber(obj.fuelLevelPercent ?? fallback?.fuelLevelPercent ?? 50, 0, 100, 50)),
    mileageIn: Math.round(cleanNumber(obj.mileageIn ?? fallback?.mileageIn ?? 0, 0, 5_000_000, 0)),
    hasRegistrationDoc: obj.hasRegistrationDoc !== undefined ? Boolean(obj.hasRegistrationDoc) : Boolean(fallback?.hasRegistrationDoc ?? true),
    hasKey: obj.hasKey !== undefined ? Boolean(obj.hasKey) : Boolean(fallback?.hasKey ?? true),
    cleanInterior: obj.cleanInterior !== undefined ? Boolean(obj.cleanInterior) : Boolean(fallback?.cleanInterior ?? true),
    damages,
    notes: obj.notes !== undefined ? cleanString(obj.notes, 1000) : fallback?.notes || ''
  };
}

type OrderPatch = Partial<
  Pick<
    RepairOrder,
    | 'status'
    | 'priority'
    | 'repairBayId'
    | 'assignedMechanicId'
    | 'description'
    | 'diagnosis'
    | 'workPerformed'
    | 'recommendations'
    | 'customerIssues'
    | 'laborItems'
    | 'partItems'
    | 'inspection'
    | 'estimatedCompletionDate'
    | 'completedDate'
    | 'paymentStatus'
    | 'paymentMethod'
  >
>;

/** Przepuszcza tylko dozwolone pola zlecenia. Pusty tekst w polu opcjonalnym czyści je. */
export function sanitizeOrderPatch(
  body: Record<string, unknown>,
  existing?: { inspection?: InspectionProtocol }
): OrderPatch {
  const patch: OrderPatch = {};

  if (body.status !== undefined) {
    if (!ORDER_STATUSES.includes(body.status as OrderStatus)) {
      throw new ValidationError('Nieprawidłowy status zlecenia.');
    }
    patch.status = body.status as OrderStatus;
  }
  if (body.priority !== undefined) {
    if (!ORDER_PRIORITIES.includes(body.priority as OrderPriority)) {
      throw new ValidationError('Nieprawidłowy priorytet zlecenia.');
    }
    patch.priority = body.priority as OrderPriority;
  }
  if (body.repairBayId !== undefined) {
    patch.repairBayId = cleanString(body.repairBayId, 64) || undefined;
  }
  if (body.assignedMechanicId !== undefined) {
    patch.assignedMechanicId = cleanString(body.assignedMechanicId, 64) || undefined;
  }
  if (body.description !== undefined) {
    patch.description = cleanString(body.description, 2000);
  }
  if (body.diagnosis !== undefined) {
    patch.diagnosis = cleanString(body.diagnosis, 3000);
  }
  if (body.workPerformed !== undefined) {
    patch.workPerformed = cleanString(body.workPerformed, 4000);
  }
  if (body.recommendations !== undefined) {
    patch.recommendations = cleanString(body.recommendations, 2000);
  }
  if (Array.isArray(body.customerIssues)) {
    patch.customerIssues = body.customerIssues
      .slice(0, 50)
      .map(s => cleanString(s, 300))
      .filter(Boolean);
  }
  if (body.laborItems !== undefined) {
    patch.laborItems = sanitizeLaborItems(body.laborItems);
  }
  if (body.partItems !== undefined) {
    patch.partItems = sanitizePartItems(body.partItems);
  }
  if (body.inspection !== undefined) {
    patch.inspection = sanitizeInspection(body.inspection, existing?.inspection);
  }
  if (body.estimatedCompletionDate !== undefined) {
    patch.estimatedCompletionDate = cleanDate(body.estimatedCompletionDate) || undefined;
  }
  if (body.completedDate !== undefined) {
    patch.completedDate = cleanDate(body.completedDate) || undefined;
  }
  if (body.paymentStatus !== undefined && (PAYMENT_STATUSES as readonly string[]).includes(String(body.paymentStatus))) {
    patch.paymentStatus = body.paymentStatus as RepairOrder['paymentStatus'];
  }
  if (body.paymentMethod !== undefined && (PAYMENT_METHODS as readonly string[]).includes(String(body.paymentMethod))) {
    patch.paymentMethod = body.paymentMethod as RepairOrder['paymentMethod'];
  }
  return patch;
}

/** O zajętości stanowiska decydują zlecenia - ręcznie można zmienić tylko nazwę i tryb konserwacji. */
export function sanitizeBayPatch(body: Record<string, unknown>, existing: RepairBay): RepairBay {
  const name = cleanString(body.name, 100) || existing.name;
  if (body.status === undefined || existing.currentOrderId) return { ...existing, name };
  return { ...existing, name, status: body.status === 'konserwacja' ? 'konserwacja' : 'wolne' };
}

export function sanitizeMechanicInput(body: Record<string, unknown>): Omit<Mechanic, 'id'> {
  const name = cleanString(body.name, 120);
  if (!name) throw new ValidationError('Imię i nazwisko mechanika jest wymagane.');
  const rawColor = cleanString(body.color, 20);
  const color = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#f97316';
  return {
    name,
    role: cleanString(body.role, 100) || 'Mechanik',
    phone: cleanString(body.phone, 40),
    specialization: cleanString(body.specialization, 200) || 'Mechanika ogólna',
    color
  };
}

export function sanitizeInventoryInput(body: Record<string, unknown>, existing?: InventoryItem): Omit<InventoryItem, 'id'> {
  const sku = cleanString(body.sku ?? existing?.sku, 60).toUpperCase();
  const name = cleanString(body.name ?? existing?.name, 200);
  if (!sku || !name) throw new ValidationError('Kod SKU oraz nazwa części są wymagane.');

  const rawCat = body.category ?? existing?.category;
  const category = INVENTORY_CATEGORIES.includes(rawCat as InventoryItem['category'])
    ? (rawCat as InventoryItem['category'])
    : 'Inne';

  return {
    sku,
    oemNumber: cleanString(body.oemNumber ?? existing?.oemNumber, 80).toUpperCase() || undefined,
    name,
    category,
    manufacturer: cleanString(body.manufacturer ?? existing?.manufacturer, 100) || 'Nieznany',
    stockQuantity: Math.round(cleanNumber(body.stockQuantity ?? existing?.stockQuantity ?? 0, 0, 1_000_000, 0)),
    minStock: Math.round(cleanNumber(body.minStock ?? existing?.minStock ?? 1, 0, 100_000, 1)),
    purchasePrice: round2(cleanNumber(body.purchasePrice ?? existing?.purchasePrice ?? 0, 0, 1_000_000, 0)),
    sellPrice: round2(cleanNumber(body.sellPrice ?? existing?.sellPrice ?? 0, 0, 1_000_000, 0)),
    unit: cleanString(body.unit ?? existing?.unit, 20) || 'szt.',
    location: cleanString(body.location ?? existing?.location, 80) || 'Magazyn'
  };
}

export function sanitizeSettingsInput(body: Record<string, unknown>, existing: WorkshopSettings): WorkshopSettings {
  return {
    workshopName: cleanString(body.workshopName ?? existing.workshopName, 120) || existing.workshopName,
    subtitle: cleanString(body.subtitle ?? existing.subtitle, 200),
    address: cleanString(body.address ?? existing.address, 240),
    phone: cleanString(body.phone ?? existing.phone, 40),
    email: cleanString(body.email ?? existing.email, 160),
    nip: cleanString(body.nip ?? existing.nip, 30),
    regon: cleanString(body.regon ?? existing.regon, 30),
    bankAccount: cleanString(body.bankAccount ?? existing.bankAccount, 80),
    defaultHourlyRate: cleanNumber(body.defaultHourlyRate ?? existing.defaultHourlyRate, 1, 10_000, 180),
    vatRate: cleanNumber(body.vatRate ?? existing.vatRate, 0, 50, 23),
    openingHours: cleanString(body.openingHours ?? existing.openingHours, 120),
    website: cleanString(body.website ?? existing.website, 200)
  };
}
