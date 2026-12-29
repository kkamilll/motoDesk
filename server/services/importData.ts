import type { WorkshopRepository } from '../db/types.js';
import { ValidationError } from '../errors.js';
import { generateTrackingCode, orderTotals, randomHex } from './orders.js';
import {
  cleanDate,
  cleanNumber,
  cleanString,
  round2,
  sanitizeCustomerInput,
  sanitizeInspection,
  sanitizeInventoryInput,
  sanitizeLaborItems,
  sanitizeMechanicInput,
  sanitizeOrderPatch,
  sanitizePartItems,
  sanitizeSettingsInput,
  sanitizeVehicleInput
} from '../validation.js';
import type {
  BookingRequest,
  RepairBay,
  RepairOrder,
  ServiceReminder,
  VehicleHistoryEntry
} from '../../src/types/workshop.js';

type Raw = Record<string, unknown>;

const BAY_TYPES = ['podnosnik_kolumnowy', 'podnosnik_nozycowy', 'diagnostyka', 'geometria', 'elektryka'] as const;
const BAY_STATUSES = ['wolne', 'zajete', 'konserwacja'] as const;
const BOOKING_STATUSES = ['nowe', 'potwierdzone', 'przyjete', 'odrzucone'] as const;
const REMINDER_STATUSES = ['oczekujace', 'wyslane', 'zrealizowane'] as const;

const today = () => new Date().toISOString().split('T')[0];
const nowIso = () => new Date().toISOString();

function records(raw: unknown, limit: number): Raw[] {
  if (!Array.isArray(raw)) return [];
  if (raw.length > limit) throw new ValidationError(`Plik zawiera zbyt wiele rekordów (limit: ${limit}).`);
  return raw.map(r => (r && typeof r === 'object' ? (r as Raw) : {}));
}

function oneOf<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

const text = (value: unknown, max: number) => cleanString(value, max) || undefined;
const idOf = (raw: Raw, prefix: string) => cleanString(raw.id, 64) || `${prefix}-${crypto.randomUUID()}`;

function parseOrder(raw: Raw): RepairOrder {
  const patch = sanitizeOrderPatch(raw);
  const laborItems = sanitizeLaborItems(raw.laborItems);
  const partItems = sanitizePartItems(raw.partItems);
  const createdAt = cleanDate(raw.createdAt) || nowIso();
  return {
    ...patch,
    id: idOf(raw, 'ord'),
    orderNumber: cleanString(raw.orderNumber, 40) || `WZ/IMP/${randomHex(4)}`,
    trackingCode: cleanString(raw.trackingCode, 40) || generateTrackingCode(),
    customerId: cleanString(raw.customerId, 80),
    vehicleId: cleanString(raw.vehicleId, 80),
    status: patch.status ?? 'nowe',
    priority: patch.priority ?? 'normalny',
    description: patch.description ?? '',
    customerIssues: patch.customerIssues ?? [],
    laborItems,
    partItems,
    inspection: sanitizeInspection(raw.inspection),
    paymentStatus: patch.paymentStatus ?? 'nieoplacone',
    ...orderTotals(laborItems, partItems),
    customerApproved: typeof raw.customerApproved === 'boolean' ? raw.customerApproved : undefined,
    customerApprovedAt: cleanDate(raw.customerApprovedAt) || undefined,
    workSessions: Array.isArray(raw.workSessions) ? records(raw.workSessions, 1000).map(s => ({
      id: idOf(s, 'ws'),
      userName: cleanString(s.userName, 120),
      startedAt: cleanDate(s.startedAt),
      endedAt: cleanDate(s.endedAt),
      hours: cleanNumber(s.hours, 0, 500, 0)
    })) : undefined,
    createdAt,
    updatedAt: cleanDate(raw.updatedAt) || createdAt
  };
}

function parseBay(raw: Raw): RepairBay {
  return {
    id: idOf(raw, 'bay'),
    name: cleanString(raw.name, 100) || 'Stanowisko',
    type: oneOf(BAY_TYPES, raw.type, 'podnosnik_kolumnowy'),
    status: oneOf(BAY_STATUSES, raw.status, 'wolne'),
    currentOrderId: text(raw.currentOrderId, 64)
  };
}

function parseBooking(raw: Raw): BookingRequest {
  return {
    id: idOf(raw, 'bk'),
    customerName: cleanString(raw.customerName, 120),
    phone: cleanString(raw.phone, 40),
    email: text(raw.email, 160),
    vehicleMakeModel: cleanString(raw.vehicleMakeModel, 120),
    plateNumber: text(raw.plateNumber, 24),
    preferredDate: cleanDate(raw.preferredDate) || today(),
    serviceType: cleanString(raw.serviceType, 100),
    notes: cleanString(raw.notes, 1000),
    status: oneOf(BOOKING_STATUSES, raw.status, 'nowe'),
    convertedOrderId: text(raw.convertedOrderId, 64),
    createdAt: cleanDate(raw.createdAt) || nowIso()
  };
}

function parseHistoryEntry(raw: Raw): VehicleHistoryEntry {
  const title = cleanString(raw.title, 200);
  return {
    id: idOf(raw, 'vh'),
    vehicleId: cleanString(raw.vehicleId, 80),
    orderId: text(raw.orderId, 64),
    orderNumber: text(raw.orderNumber, 40),
    date: cleanDate(raw.date) || today(),
    mileage: Math.round(cleanNumber(raw.mileage, 0, 5_000_000, 0)),
    title,
    diagnosis: text(raw.diagnosis, 3000),
    workPerformed: cleanString(raw.workPerformed, 4000) || title,
    partsUsed: Array.isArray(raw.partsUsed)
      ? raw.partsUsed.slice(0, 150).map(x => cleanString(x, 280)).filter(Boolean)
      : [],
    recommendations: text(raw.recommendations, 2000),
    mechanicName: text(raw.mechanicName, 120),
    totalCost: round2(cleanNumber(raw.totalCost, 0, 1_000_000, 0)),
    source: oneOf(['zlecenie', 'reczny'] as const, raw.source, 'zlecenie'),
    createdAt: cleanDate(raw.createdAt) || nowIso()
  };
}

function parseReminder(raw: Raw): ServiceReminder {
  return {
    id: idOf(raw, 'rem'),
    vehicleId: cleanString(raw.vehicleId, 80),
    customerId: cleanString(raw.customerId, 80),
    orderId: text(raw.orderId, 64),
    title: cleanString(raw.title, 200),
    dueDate: cleanDate(raw.dueDate),
    dueMileage: raw.dueMileage ? Math.round(cleanNumber(raw.dueMileage, 0, 5_000_000, 0)) : undefined,
    notes: text(raw.notes, 600),
    status: oneOf(REMINDER_STATUSES, raw.status, 'oczekujace'),
    sentAt: cleanDate(raw.sentAt) || undefined,
    createdAt: cleanDate(raw.createdAt) || nowIso()
  };
}

/**
 * Sprawdza całą kopię zapasową, zanim cokolwiek zostanie zapisane - uszkodzony rekord
 * odrzuca plik w całości, zamiast zostawić bazę zaimportowaną do połowy.
 */
export function parseBackup(data: Raw) {
  if (!Array.isArray(data.orders) || !Array.isArray(data.customers) || !Array.isArray(data.vehicles)) {
    throw new ValidationError('Niepoprawny format pliku kopii zapasowej.');
  }
  return {
    customers: records(data.customers, 20_000).map(r => ({
      ...sanitizeCustomerInput(r),
      id: idOf(r, 'c'),
      createdAt: cleanDate(r.createdAt) || today()
    })),
    vehicles: records(data.vehicles, 20_000).map(r => ({ ...sanitizeVehicleInput(r), id: idOf(r, 'v') })),
    mechanics: records(data.mechanics, 500).map(r => ({ ...sanitizeMechanicInput(r), id: idOf(r, 'm') })),
    inventory: records(data.inventory, 20_000).map(r => ({ ...sanitizeInventoryInput(r), id: idOf(r, 'part') })),
    bays: records(data.bays, 200).map(parseBay),
    orders: records(data.orders, 50_000).map(parseOrder),
    bookings: records(data.bookings, 20_000).map(parseBooking),
    vehicleHistory: records(data.vehicleHistory, 100_000)
      .map(parseHistoryEntry)
      .filter(h => h.vehicleId && h.title),
    reminders: records(data.reminders, 50_000)
      .map(parseReminder)
      .filter(r => r.vehicleId && r.title && r.dueDate),
    settings: data.settings && typeof data.settings === 'object' ? (data.settings as Raw) : null
  };
}

/** Dopisuje dane z kopii do bazy; rekordy o tych samych identyfikatorach są nadpisywane. */
export async function importBackup(repo: WorkshopRepository, data: Raw): Promise<void> {
  const backup = parseBackup(data);

  for (const x of backup.customers) await repo.saveCustomer(x);
  for (const x of backup.vehicles) await repo.saveVehicle(x);
  for (const x of backup.mechanics) await repo.saveMechanic(x);
  for (const x of backup.inventory) await repo.saveInventoryItem(x);
  for (const x of backup.bays) await repo.saveBay(x);
  for (const x of backup.orders) {
    const sameCode = await repo.getOrderByTrackingCode(x.trackingCode);
    const trackingCode = sameCode && sameCode.id !== x.id ? generateTrackingCode() : x.trackingCode;
    await repo.saveOrder({ ...x, trackingCode });
  }
  for (const x of backup.bookings) await repo.saveBooking(x);
  for (const x of backup.vehicleHistory) await repo.saveVehicleHistory(x);
  for (const x of backup.reminders) await repo.saveReminder(x);
  if (backup.settings) {
    await repo.saveSettings(sanitizeSettingsInput(backup.settings, await repo.getSettings()));
  }
}
