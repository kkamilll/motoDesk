import { getRepo } from '../db/repo.js';
import { HttpError } from '../errors.js';
import { round2 } from '../validation.js';
import type {
  InventoryItem,
  LaborItem,
  OrderPartItem,
  RepairOrder,
  Vehicle,
  VehicleHistoryEntry
} from '../../src/types/workshop.js';

let queue: Promise<unknown> = Promise.resolve();

/**
 * Wykonuje operacje na zleceniach jedna po drugiej. Każda składa się z kilku odczytów i zapisów
 * (numeracja, magazyn, stanowiska), więc dwa równoległe żądania mogłyby nadać ten sam numer
 * albo dwa razy zdjąć ostatnią część. Wystarcza przy jednym procesie serwera.
 */
export function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}

/** Kryptograficznie losowy ciąg szesnastkowy. */
export function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');
}

export function generateTrackingCode(): string {
  const raw = randomHex(6).toUpperCase();
  return `MD-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function orderTotals(laborItems: LaborItem[], partItems: OrderPartItem[]) {
  const totalLabor = round2(laborItems.reduce((sum, i) => sum + i.total, 0));
  const totalParts = round2(partItems.reduce((sum, i) => sum + i.total, 0));
  return { totalLabor, totalParts, grandTotal: round2(totalLabor + totalParts) };
}

/**
 * Kolejny numer zlecenia w formacie WZ/RRRR/MM/NNN, liczony od najwyższego istniejącego
 * numeru w miesiącu — usunięcie zlecenia nie powoduje zdublowania numeru.
 */
async function nextOrderNumber(now: Date): Promise<string> {
  const prefix = `WZ/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/`;
  const sequences = (await getRepo().listOrders())
    .filter(o => o.orderNumber.startsWith(prefix))
    .map(o => Number.parseInt(o.orderNumber.slice(prefix.length), 10))
    .filter(Number.isFinite);
  return `${prefix}${String(Math.max(0, ...sequences) + 1).padStart(3, '0')}`;
}

type OrderDraft = Omit<
  RepairOrder,
  'id' | 'orderNumber' | 'trackingCode' | 'totalLabor' | 'totalParts' | 'grandTotal' | 'createdAt' | 'updatedAt'
>;

/** Zapisuje nowe zlecenie wraz z numerem, stanem magazynu i stanowiskiem. Wywołuj wewnątrz serialize(). */
export async function createOrder(draft: OrderDraft): Promise<{ order: RepairOrder; inventory: InventoryItem[] }> {
  const now = new Date();
  const order: RepairOrder = {
    ...draft,
    ...orderTotals(draft.laborItems, draft.partItems),
    id: `ord-${crypto.randomUUID()}`,
    orderNumber: await nextOrderNumber(now),
    trackingCode: generateTrackingCode(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  };
  await assertStockAvailable([], order.partItems);
  await assertBayAvailable(undefined, order);
  await getRepo().saveOrder(order);
  await syncBays(undefined, order);
  return { order, inventory: await syncStock([], order.partItems) };
}

/** Zmiana zużycia części magazynowych: dodatnia wartość = do zdjęcia ze stanu. */
function stockDelta(before: OrderPartItem[], after: OrderPartItem[]): Map<string, number> {
  const delta = new Map<string, number>();
  const add = (parts: OrderPartItem[], sign: 1 | -1) => {
    for (const p of parts) {
      if (p.partId) delta.set(p.partId, round2((delta.get(p.partId) ?? 0) + sign * p.quantity));
    }
  };
  add(after, 1);
  add(before, -1);
  return delta;
}

/** Odrzuca zmianę, jeśli w magazynie nie ma tylu sztuk — inaczej zwrot części zawyżałby stan. */
export async function assertStockAvailable(before: OrderPartItem[], after: OrderPartItem[]): Promise<void> {
  for (const [id, consumed] of stockDelta(before, after)) {
    if (consumed <= 0) continue;
    const item = await getRepo().getInventoryItem(id);
    if (item && item.stockQuantity < consumed) {
      throw new HttpError(409, `Za mało na stanie: ${item.name} (dostępne: ${item.stockQuantity} ${item.unit}).`);
    }
  }
}

/** Zdejmuje ze stanu dodane części i zwraca usunięte. Zwraca zmienione kartoteki. */
export async function syncStock(before: OrderPartItem[], after: OrderPartItem[]): Promise<InventoryItem[]> {
  const repo = getRepo();
  const changed: InventoryItem[] = [];
  for (const [id, consumed] of stockDelta(before, after)) {
    if (consumed === 0) continue;
    const item = await repo.getInventoryItem(id);
    if (!item) continue;
    const stockQuantity = Math.max(0, round2(item.stockQuantity - consumed));
    changed.push(await repo.saveInventoryItem({ ...item, stockQuantity }));
  }
  return changed;
}

/** Stanowisko faktycznie zajmowane przez zlecenie — wydane auto już go nie blokuje. */
function heldBay(order: RepairOrder | undefined): string | undefined {
  return order && order.status !== 'zakonczone' ? order.repairBayId : undefined;
}

export async function assertBayAvailable(before: RepairOrder | undefined, after: RepairOrder): Promise<void> {
  const bayId = heldBay(after);
  if (!bayId || bayId === heldBay(before)) return;
  const bay = await getRepo().getBay(bayId);
  if (!bay) throw new HttpError(400, 'Wybrane stanowisko nie istnieje.');
  if (bay.status === 'konserwacja') throw new HttpError(409, `${bay.name} jest w konserwacji.`);
  if (bay.currentOrderId && bay.currentOrderId !== after.id) {
    throw new HttpError(409, `${bay.name} jest zajęte przez inne auto.`);
  }
}

/** Zwalnia stanowisko opuszczone przez zlecenie i zajmuje nowe. */
export async function syncBays(before: RepairOrder | undefined, after: RepairOrder | undefined): Promise<void> {
  const repo = getRepo();
  const from = heldBay(before);
  const to = heldBay(after);
  if (from === to) return;
  if (from) {
    const bay = await repo.getBay(from);
    if (bay && bay.currentOrderId === before!.id) {
      await repo.saveBay({ ...bay, status: 'wolne', currentOrderId: undefined });
    }
  }
  if (to) {
    const bay = await repo.getBay(to);
    if (bay) await repo.saveBay({ ...bay, status: 'zajete', currentOrderId: after!.id });
  }
}

/** Zapisuje ukończoną naprawę w książce serwisowej pojazdu i podbija jego przebieg. */
export async function recordInServiceBook(
  order: RepairOrder
): Promise<{ historyEntry?: VehicleHistoryEntry; vehicle?: Vehicle }> {
  if (order.status !== 'gotowe' && order.status !== 'zakonczone') return {};
  const repo = getRepo();
  const [existing, mechanics, vehicle] = await Promise.all([
    repo.findHistoryByOrderId(order.id),
    repo.listMechanics(),
    repo.getVehicle(order.vehicleId)
  ]);

  const historyEntry = await repo.saveVehicleHistory({
    id: existing?.id ?? `vh-${crypto.randomUUID()}`,
    vehicleId: order.vehicleId,
    orderId: order.id,
    orderNumber: order.orderNumber,
    date: (order.completedDate || order.updatedAt).split('T')[0],
    mileage: order.inspection.mileageIn || vehicle?.mileage || 0,
    title: order.description.slice(0, 180) || `Zlecenie ${order.orderNumber}`,
    diagnosis: order.diagnosis,
    workPerformed: order.workPerformed || order.laborItems.map(l => l.description).join('; ') || order.description,
    partsUsed: order.partItems.map(p => `${p.name} (${p.quantity} szt.)`),
    recommendations: order.recommendations,
    mechanicName: mechanics.find(m => m.id === order.assignedMechanicId)?.name,
    totalCost: order.grandTotal,
    source: 'zlecenie',
    createdAt: existing?.createdAt ?? new Date().toISOString()
  });

  if (vehicle && historyEntry.mileage > vehicle.mileage) {
    return { historyEntry, vehicle: await repo.saveVehicle({ ...vehicle, mileage: historyEntry.mileage }) };
  }
  return { historyEntry };
}
