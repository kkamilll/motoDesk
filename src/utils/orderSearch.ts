import type { Customer, RepairOrder, Vehicle } from '../types/workshop';

/** Wyszukiwanie zlecenia po numerze, opisie, kliencie, telefonie, tablicy, VIN lub modelu. */
export function orderMatches(order: RepairOrder, query: string, customer?: Customer, vehicle?: Vehicle): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const compact = q.replace(/\s/g, '');
  return (
    [order.orderNumber, order.description, customer?.name, vehicle?.vin, vehicle && `${vehicle.make} ${vehicle.model}`].some(
      text => text?.toLowerCase().includes(q)
    ) ||
    // Tablice i telefony bywają wpisywane ze spacjami i bez
    [customer?.phone, vehicle?.plateNumber].some(text => text?.toLowerCase().replace(/\s/g, '').includes(compact))
  );
}
