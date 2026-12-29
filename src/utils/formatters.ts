import { OrderStatus, OrderPriority } from '../types/workshop';

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: 'PLN',
    minimumFractionDigits: 2
  }).format(amount);
};

/** Poprawna odmiana polskich rzeczowników (np. 1 auto, 2 auta, 5 aut). */
export const pluralizePl = (count: number, one: string, few: string, many: string): string => {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (abs === 1) return one;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return few;
  return many;
};

export const formatDate = (dateStr?: string): string => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('pl-PL', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch {
    return dateStr;
  }
};

export const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; bg: string; text: string; border: string; dot: string; accentTop: string }
> = {
  nowe: {
    label: 'Nowe przyjęcie',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
    accentTop: 'border-t-blue-500'
  },
  diagnoza: {
    label: 'Weryfikacja / Diagnoza',
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
    dot: 'bg-purple-500',
    accentTop: 'border-t-purple-500'
  },
  czesci: {
    label: 'Oczekiwanie na części',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    accentTop: 'border-t-amber-500'
  },
  w_trakcie: {
    label: 'W naprawie',
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
    accentTop: 'border-t-orange-500'
  },
  kontrola: {
    label: 'Kontrola jakości',
    bg: 'bg-teal-50',
    text: 'text-teal-700',
    border: 'border-teal-200',
    dot: 'bg-teal-500',
    accentTop: 'border-t-teal-500'
  },
  gotowe: {
    label: 'Gotowe do odbioru',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    accentTop: 'border-t-emerald-500'
  },
  zakonczone: {
    label: 'Wydane / Zakończone',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-300',
    dot: 'bg-slate-500',
    accentTop: 'border-t-slate-400'
  }
};

export const PRIORITY_CONFIG: Record<
  OrderPriority,
  { label: string; color: string; badge: string }
> = {
  niski: {
    label: 'Niski',
    color: 'text-slate-500',
    badge: 'bg-slate-100 text-slate-600 border-slate-200'
  },
  normalny: {
    label: 'Normalny',
    color: 'text-blue-600',
    badge: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  wysoki: {
    label: 'Wysoki',
    color: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-800 border-amber-300 font-semibold'
  },
  pilny: {
    label: 'PILNY',
    color: 'text-rose-700 font-bold',
    badge: 'bg-rose-600 text-white border-rose-700 font-bold'
  }
};

/** Liczebnik z odmianą: 1 pojazd, 2 pojazdy, 5 pojazdów. */
export function pluralize(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (n === 1) return `${n} ${one}`;
  return `${n} ${mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many}`;
}
