import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ClipboardList, Car, User, ArrowRight } from 'lucide-react';
import { useWorkshop } from '../../context/WorkshopContext';
import { STATUS_CONFIG } from '../../utils/formatters';

type ResultItem =
  | { kind: 'order'; id: string; title: string; subtitle: string; badge?: string }
  | { kind: 'vehicle'; id: string; customerId: string; title: string; subtitle: string }
  | { kind: 'customer'; id: string; title: string; subtitle: string };

const MAX_PER_GROUP = 5;

/** Ujednolica tekst do porównań: małe litery, bez spacji i myślników (tablice, telefony, VIN). */
function norm(v: string | undefined): string {
  return (v || '').toLowerCase().replace(/[\s-]+/g, '');
}

interface GlobalSearchProps {
  autoFocus?: boolean;
  /** Wywoływane po wybraniu wyniku (np. zamknięcie nakładki mobilnej). */
  onNavigate?: () => void;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({ autoFocus, onNavigate }) => {
  const {
    orders,
    vehicles,
    customers,
    getVehicle,
    getCustomer,
    setSelectedOrderId,
    setCurrentView,
    setSearchQuery,
    setFocusedCustomerId
  } = useWorkshop();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo<ResultItem[]>(() => {
    const q = norm(query);
    if (q.length < 2) return [];
    const hit = (...fields: (string | undefined)[]) => fields.some(f => norm(f).includes(q));

    const orderResults: ResultItem[] = orders
      .filter(o => {
        const v = getVehicle(o.vehicleId);
        const c = getCustomer(o.customerId);
        return hit(o.orderNumber, o.trackingCode, o.description, v?.plateNumber, v?.vin, c?.name);
      })
      .slice(0, MAX_PER_GROUP)
      .map(o => {
        const v = getVehicle(o.vehicleId);
        return {
          kind: 'order',
          id: o.id,
          title: `${o.orderNumber} • ${v ? `${v.make} ${v.model}` : 'Pojazd'}`,
          subtitle: `${v?.plateNumber || ''} • ${getCustomer(o.customerId)?.name || ''}`,
          badge: STATUS_CONFIG[o.status]?.label
        };
      });

    const vehicleResults: ResultItem[] = vehicles
      .filter(v => hit(v.plateNumber, v.vin, `${v.make} ${v.model}`))
      .slice(0, MAX_PER_GROUP)
      .map(v => ({
        kind: 'vehicle',
        id: v.id,
        customerId: v.customerId,
        title: `${v.plateNumber} • ${v.make} ${v.model}`,
        subtitle: getCustomer(v.customerId)?.name || ''
      }));

    const customerResults: ResultItem[] = customers
      .filter(c => hit(c.name, c.phone, c.email, c.nip, c.companyName))
      .slice(0, MAX_PER_GROUP)
      .map(c => ({ kind: 'customer', id: c.id, title: c.name, subtitle: c.phone }));

    return [...orderResults, ...vehicleResults, ...customerResults];
  }, [query, orders, vehicles, customers, getVehicle, getCustomer]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const finish = () => {
    setOpen(false);
    setQuery('');
    onNavigate?.();
  };

  const choose = (r: ResultItem) => {
    if (r.kind === 'order') {
      setSelectedOrderId(r.id);
    } else {
      setFocusedCustomerId(r.kind === 'vehicle' ? r.customerId : r.id);
      setCurrentView('customers');
    }
    finish();
  };

  const showAllOrders = () => {
    setSearchQuery(query);
    setCurrentView('orders');
    finish();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive(a => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(a => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[active]) choose(results[active]);
      else if (query.trim()) showAllOrders();
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const icons = { order: ClipboardList, vehicle: Car, customer: User } as const;
  const groupLabel = { order: 'Zlecenia', vehicle: 'Pojazdy', customer: 'Klienci' } as const;

  return (
    <div ref={boxRef} className="relative w-full">
      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        autoFocus={autoFocus}
        placeholder="Szukaj: rejestracja, VIN, klient, nr zlecenia…"
        value={query}
        onChange={e => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="global-search-results"
        aria-autocomplete="list"
        className="w-full bg-slate-100/80 border border-transparent pl-10 pr-4 py-2 rounded-full text-sm text-slate-900 placeholder-slate-400 hover:bg-slate-100 focus:outline-none focus:bg-white focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10 transition-all"
      />

      {open && norm(query).length >= 2 && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-2xl shadow-lift overflow-hidden z-50 max-h-[70vh] overflow-y-auto"
        >
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-slate-500">Brak wyników dla „{query}”</div>
          ) : (
            results.map((r, i) => {
              const Icon = icons[r.kind];
              const showHeader = i === 0 || results[i - 1].kind !== r.kind;
              return (
                <React.Fragment key={`${r.kind}-${r.id}`}>
                  {showHeader && (
                    <div className="px-4 pt-3 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      {groupLabel[r.kind]}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(r)}
                    className={`w-full flex items-center gap-3 px-4 py-2 text-left ${i === active ? 'bg-brand-50' : 'hover:bg-slate-50'}`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-slate-600" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900 truncate">{r.title}</span>
                      <span className="block text-xs text-slate-500 truncate">{r.subtitle}</span>
                    </span>
                    {r.kind === 'order' && r.badge && (
                      <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full shrink-0">{r.badge}</span>
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
          <button
            type="button"
            onClick={showAllOrders}
            className="w-full flex items-center justify-between px-4 py-2.5 border-t border-slate-100 text-xs font-bold text-brand-600 hover:bg-slate-50"
          >
            Filtruj tablicę zleceń: „{query}” <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
