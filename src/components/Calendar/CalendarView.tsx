import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Phone, CarFront, Bell, CalendarCheck } from 'lucide-react';
import { useWorkshop } from '../../context/WorkshopContext';

/** Lokalna data w formacie YYYY-MM-DD (bez przesunięć strefy czasowej). */
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfWeek(d: Date): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (r.getDay() + 6) % 7; // poniedziałek = 0
  r.setDate(r.getDate() - dow);
  return r;
}

type CalEvent =
  | { kind: 'booking'; id: string; title: string; subtitle: string; phone: string; status: string }
  | { kind: 'pickup'; id: string; title: string; subtitle: string }
  | { kind: 'reminder'; id: string; title: string; subtitle: string };

export const CalendarView: React.FC = () => {
  const {
    bookings,
    orders,
    reminders,
    getVehicle,
    getCustomer,
    setSelectedOrderId,
    convertBookingToOrder,
    currentUser
  } = useWorkshop();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const canConvert = currentUser?.role === 'admin' || currentUser?.role === 'doradca';
  const todayKey = ymd(new Date());

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + i);
        return d;
      }),
    [weekStart]
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    const push = (key: string, ev: CalEvent) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(ev);
    };
    for (const b of bookings) {
      if (b.status === 'odrzucone' || b.status === 'przyjete') continue;
      push(b.preferredDate.slice(0, 10), {
        kind: 'booking',
        id: b.id,
        title: `${b.customerName} • ${b.vehicleMakeModel}`,
        subtitle: b.serviceType,
        phone: b.phone,
        status: b.status
      });
    }
    for (const o of orders) {
      if (!o.estimatedCompletionDate || o.status === 'zakonczone') continue;
      const v = getVehicle(o.vehicleId);
      push(o.estimatedCompletionDate.slice(0, 10), {
        kind: 'pickup',
        id: o.id,
        title: v ? `${v.make} ${v.model}` : o.orderNumber,
        subtitle: `${v?.plateNumber || ''} • ${getCustomer(o.customerId)?.name || ''}`
      });
    }
    for (const r of reminders) {
      if (r.status === 'zrealizowane') continue;
      const v = getVehicle(r.vehicleId);
      push(r.dueDate.slice(0, 10), {
        kind: 'reminder',
        id: r.id,
        title: r.title,
        subtitle: v ? `${v.plateNumber} • ${getCustomer(r.customerId)?.name || ''}` : ''
      });
    }
    return map;
  }, [bookings, orders, reminders, getVehicle, getCustomer]);

  const shiftWeek = (delta: number) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + delta * 7);
    setWeekStart(d);
  };

  const rangeLabel = `${days[0].toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString(
    'pl-PL',
    { day: 'numeric', month: 'short', year: 'numeric' }
  )}`;

  const styles = {
    booking: { box: 'bg-sky-50 border-sky-200', icon: CalendarCheck, iconCls: 'text-sky-600', label: 'Wizyta' },
    pickup: { box: 'bg-emerald-50 border-emerald-200', icon: CarFront, iconCls: 'text-emerald-600', label: 'Odbiór' },
    reminder: { box: 'bg-amber-50 border-amber-200', icon: Bell, iconCls: 'text-amber-600', label: 'Przypomnienie' }
  } as const;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-brand-600" /> Kalendarz
        </h2>
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full p-1 shadow-soft">
          <button onClick={() => shiftWeek(-1)} className="p-1.5 rounded-full hover:bg-slate-100" aria-label="Poprzedni tydzień">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs sm:text-sm font-bold text-slate-800 px-1 min-w-[150px] text-center">{rangeLabel}</span>
          <button onClick={() => shiftWeek(1)} className="p-1.5 rounded-full hover:bg-slate-100" aria-label="Następny tydzień">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setWeekStart(startOfWeek(new Date()))}
            className="px-3 py-1 rounded-full text-xs font-bold bg-slate-900 text-white hover:bg-slate-800"
          >
            Dziś
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
        {(Object.keys(styles) as Array<keyof typeof styles>).map(k => {
          const Icon = styles[k].icon;
          return (
            <span key={k} className="flex items-center gap-1">
              <Icon className={`w-3.5 h-3.5 ${styles[k].iconCls}`} /> {styles[k].label}
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2 sm:gap-3">
        {days.map(d => {
          const key = ymd(d);
          const events = eventsByDay.get(key) || [];
          const isToday = key === todayKey;
          const isWeekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div
              key={key}
              className={`bg-white border rounded-2xl p-2.5 flex flex-col gap-2 xl:min-h-[220px] ${
                isToday ? 'border-brand-400 ring-2 ring-brand-500/15' : 'border-slate-200'
              } ${isWeekend ? 'xl:bg-slate-50/70' : ''}`}
            >
              <div className="flex items-baseline justify-between px-0.5">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${isToday ? 'text-brand-600' : 'text-slate-500'}`}>
                  {d.toLocaleDateString('pl-PL', { weekday: 'short' })}
                </span>
                <span className={`text-lg font-black ${isToday ? 'text-brand-600' : 'text-slate-900'}`}>{d.getDate()}</span>
              </div>

              {events.length === 0 ? (
                <div className="text-[11px] text-slate-400 px-0.5 xl:flex-1">—</div>
              ) : (
                events.map(ev => {
                  const st = styles[ev.kind];
                  const Icon = st.icon;
                  return (
                    <div key={`${ev.kind}-${ev.id}`} className={`border rounded-xl p-2 text-xs space-y-1 ${st.box}`}>
                      <div className="flex items-start gap-1.5">
                        <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${st.iconCls}`} />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 leading-snug break-words">{ev.title}</div>
                          {ev.subtitle && <div className="text-[11px] text-slate-600 break-words">{ev.subtitle}</div>}
                        </div>
                      </div>
                      {ev.kind === 'booking' && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          <a
                            href={`tel:${ev.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-sky-200 rounded-lg font-bold text-sky-700"
                          >
                            <Phone className="w-3 h-3" /> Zadzwoń
                          </a>
                          {canConvert && (
                            <button
                              onClick={() => void convertBookingToOrder(ev.id).catch(() => undefined)}
                              className="px-2 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold"
                            >
                              Przyjmij
                            </button>
                          )}
                        </div>
                      )}
                      {ev.kind === 'pickup' && (
                        <button
                          onClick={() => setSelectedOrderId(ev.id)}
                          className="px-2 py-1 bg-white border border-emerald-200 rounded-lg font-bold text-emerald-700"
                        >
                          Otwórz zlecenie
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
