import type { Customer, RepairOrder, Vehicle } from '../types/workshop';
import { STATUS_CONFIG } from './formatters';

function csvCell(value: string | number | undefined | null): string {
  let str = String(value ?? '');
  // Nazwisko z formularza online typu „=HYPERLINK(...)” Excel wykonałby jako formułę
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[;"\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const PAYMENT_LABELS: Record<RepairOrder['paymentStatus'], string> = {
  nieoplacone: 'Nieopłacone',
  czesciowo: 'Częściowo',
  oplacone: 'Opłacone'
};

export function exportOrdersToCsv(
  orders: RepairOrder[],
  getCustomer: (id?: string) => Customer | undefined,
  getVehicle: (id?: string) => Vehicle | undefined,
  vatRate = 23
): void {
  const vatMultiplier = 1 + vatRate / 100;
  const header = [
    'Numer zlecenia',
    'Data utworzenia',
    'Status',
    'Klient',
    'NIP',
    'Pojazd',
    'Nr rejestracyjny',
    'Robocizna brutto (PLN)',
    'Części brutto (PLN)',
    'Razem netto (PLN)',
    `VAT ${vatRate}% (PLN)`,
    'Razem brutto (PLN)',
    'Status płatności',
    'Metoda płatności'
  ];

  const rows = orders.map((order) => {
    const customer = getCustomer(order.customerId);
    const vehicle = getVehicle(order.vehicleId);
    const net = order.grandTotal / vatMultiplier;
    const vat = order.grandTotal - net;

    return [
      order.orderNumber,
      order.createdAt.slice(0, 10),
      STATUS_CONFIG[order.status]?.label || order.status,
      customer?.companyName || customer?.name || '',
      customer?.nip || '',
      vehicle ? `${vehicle.make} ${vehicle.model}` : '',
      vehicle?.plateNumber || '',
      order.totalLabor.toFixed(2).replace('.', ','),
      order.totalParts.toFixed(2).replace('.', ','),
      net.toFixed(2).replace('.', ','),
      vat.toFixed(2).replace('.', ','),
      order.grandTotal.toFixed(2).replace('.', ','),
      PAYMENT_LABELS[order.paymentStatus] || order.paymentStatus,
      order.paymentMethod || ''
    ].map(csvCell).join(';');
  });

  // UTF-8 BOM zapewnia poprawne polskie znaki po otwarciu w Excelu
  const csvContent = '\uFEFF' + [header.map(csvCell).join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `motodesk_finanse_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
