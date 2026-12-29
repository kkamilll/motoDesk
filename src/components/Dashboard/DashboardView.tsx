import React from 'react';
import { PageHeader } from '../Common/PageHeader';
import { useWorkshop } from '../../context/WorkshopContext';
import { LicensePlate } from '../Common/LicensePlate';
import { RemindersPanel } from '../Reminders/RemindersPanel';
import { formatCurrency, pluralizePl, STATUS_CONFIG, PRIORITY_CONFIG } from '../../utils/formatters';
import type { OrderStatus } from '../../types/workshop';
import {
  Wrench,
  Car,
  Plus,
  Phone,
  AlertTriangle,
  CheckCircle2,
  Package,
  Printer,
  ChevronRight,
  Wallet,
  TrendingUp,
  ArrowRight,
  User,
  MapPin,
  ClipboardCheck,
  Calendar,
  Trash2
} from 'lucide-react';

const TILE_TONES = {
  sky: { chip: 'bg-sky-50 text-sky-600 ring-sky-100', bar: 'bg-sky-500' },
  amber: { chip: 'bg-amber-50 text-amber-600 ring-amber-100', bar: 'bg-amber-500' },
  emerald: { chip: 'bg-emerald-50 text-emerald-600 ring-emerald-100', bar: 'bg-emerald-500' }
} as const;

const StatTile: React.FC<{
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: keyof typeof TILE_TONES;
  value: React.ReactNode;
  valueClassName?: string;
  hint: string;
  progress?: number;
  onClick: () => void;
}> = ({ label, icon: Icon, tone, value, valueClassName = 'text-slate-900', hint, progress, onClick }) => {
  const t = TILE_TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-soft hover:shadow-lift hover:-translate-y-0.5 transition-all"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center ring-1 ${t.chip}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div className={`text-xl sm:text-2xl font-black font-mono mt-2.5 truncate tracking-tight ${valueClassName}`}>{value}</div>
      {progress !== undefined ? (
        <div className="mt-2">
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div className={`h-full rounded-full ${t.bar} transition-all`} style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="text-xs text-slate-500 mt-1.5">{hint}</div>
        </div>
      ) : (
        <div className="text-xs text-slate-500 mt-1">{hint}</div>
      )}
    </button>
  );
};

export const DashboardView: React.FC = () => {
  const {
    orders,
    bays,
    mechanics,
    inventory,
    bookings,
    convertBookingToOrder,
    deleteBooking,
    setSelectedOrderId,
    setPrintingOrderId,
    setClientReportOrderId,
    openNewOrder,
    setCurrentView,
    setOrderStatus,
    getVehicle,
    getCustomer,
    getMechanic,
    getBay,
    currentUser
  } = useWorkshop();

  const isMechanic = currentUser?.role === 'mechanik';
  const pendingBookings = bookings.filter(b => b.status === 'nowe' || b.status === 'potwierdzone');
  const activeOrders = orders.filter(o => o.status !== 'zakonczone');
  const readyOrders = orders.filter(o => o.status === 'gotowe');
  const urgentOrders = activeOrders.filter(o => o.priority === 'pilny');
  const unpaidOrders = orders.filter(o => o.paymentStatus !== 'oplacone' && o.grandTotal > 0);
  const unpaidTotal = unpaidOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  const lowStockItems = inventory.filter(i => i.stockQuantity <= i.minStock);

  const totalRevenue = orders.reduce((sum, o) => sum + o.grandTotal, 0);
  const totalLabor = orders.reduce((sum, o) => sum + o.totalLabor, 0);
  const occupiedBaysCount = bays.filter(b => b.status === 'zajete').length;
  const freeBaysCount = bays.filter(b => b.status === 'wolne').length;

  const todayFormatted = new Intl.DateTimeFormat('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  return (
    <div className="space-y-5">
      {/* Compact Command Header */}
      <PageHeader title="Pulpit" subtitle={todayFormatted[0].toUpperCase() + todayFormatted.slice(1)}>
        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          {!isMechanic && (
            <button
              onClick={() => openNewOrder()}
              className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs sm:text-sm shadow-sm active:scale-95 transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Przyjmij pojazd</span>
            </button>
          )}
          <button
            onClick={() => setCurrentView('orders')}
            className={`flex items-center justify-center px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm shadow-sm transition-colors whitespace-nowrap ${
              isMechanic ? 'col-span-2' : ''
            }`}
          >
            Tablica zleceń
          </button>
        </div>
      </PageHeader>

      {/* NEW ONLINE BOOKINGS FROM PUBLIC WEBSITE */}
      {pendingBookings.length > 0 && (
        <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-extrabold text-sm text-sky-950">
                  Nowe rezerwacje ze strony internetowej ({pendingBookings.length})
                </h2>
                <p className="text-xs text-sky-700">
                  Klienci wysłali prośbę o wizytę — oddzwoń lub zamień w zlecenie jednym kliknięciem.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingBookings.map(b => (
              <div key={b.id} className="bg-white border border-sky-200 rounded-xl p-3.5 flex flex-col justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-slate-900">{b.customerName}</span>
                    <span className="font-mono text-[11px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg">
                      Termin: {b.preferredDate}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600">
                    <a href={`tel:${b.phone.replace(/\s+/g, '')}`} className="font-bold text-brand-600 hover:underline inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {b.phone}
                    </a>
                    <span className="font-bold text-slate-800">{b.vehicleMakeModel}</span>
                    {b.plateNumber && <span className="font-mono font-bold text-slate-600">({b.plateNumber})</span>}
                  </div>
                  <p className="text-slate-600 pt-1">
                    <strong>{b.serviceType}</strong>{b.notes ? ` — ${b.notes}` : ''}
                  </p>
                </div>

                {!isMechanic && (
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => void convertBookingToOrder(b.id)}
                      className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-lg transition-colors"
                    >
                      Przyjmij jako zlecenie
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Usunąć zgłoszenie: ${b.customerName}?`)) void deleteBooking(b.id);
                      }}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                      title="Odrzuć / usuń zgłoszenie"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Owner Alerts (Ready to call / Low stock / Urgent) */}
      {(readyOrders.length > 0 || lowStockItems.length > 0 || urgentOrders.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {readyOrders.length > 0 && (
            <div className="bg-gradient-to-r from-emerald-50 via-emerald-50/60 to-white border border-emerald-200/70 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-soft">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl shadow-sm ring-4 ring-white bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-800">
                    Gotowe do odbioru ({readyOrders.length})
                  </div>
                  <div className="text-xs text-emerald-700 truncate">
                    {readyOrders.map(o => getVehicle(o.vehicleId)?.plateNumber).filter(Boolean).join(', ')}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrderId(readyOrders[0].id)}
                className="shrink-0 text-xs font-bold text-emerald-800 hover:text-emerald-950 bg-white border border-emerald-200 px-3 py-1.5 rounded-full shadow-sm hover:shadow transition-shadow"
              >
                Otwórz
              </button>
            </div>
          )}

          {urgentOrders.length > 0 && (
            <div className="bg-gradient-to-r from-rose-50 via-rose-50/60 to-white border border-rose-200/70 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-soft">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl shadow-sm ring-4 ring-white bg-rose-600 text-white flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-rose-800">
                    Pilne zlecenia ({urgentOrders.length})
                  </div>
                  <div className="text-xs text-rose-700 truncate">
                    {urgentOrders.map(o => getVehicle(o.vehicleId)?.make + ' ' + getVehicle(o.vehicleId)?.model).join(', ')}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrderId(urgentOrders[0].id)}
                className="shrink-0 text-xs font-bold text-rose-800 hover:text-rose-950 bg-white border border-rose-200 px-3 py-1.5 rounded-full shadow-sm hover:shadow transition-shadow"
              >
                Sprawdź
              </button>
            </div>
          )}

          {lowStockItems.length > 0 && (
            <div className="bg-gradient-to-r from-amber-50 via-amber-50/60 to-white border border-amber-200/70 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-soft">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl shadow-sm ring-4 ring-white bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-amber-900">
                    Braki w magazynie ({lowStockItems.length})
                  </div>
                  <div className="text-xs text-amber-800 truncate">
                    {lowStockItems.map(i => i.name).slice(0, 2).join(', ')}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setCurrentView('inventory')}
                className="shrink-0 text-xs font-bold text-amber-900 hover:text-amber-950 bg-white border border-amber-200 px-3 py-1.5 rounded-full shadow-sm hover:shadow transition-shadow"
              >
                Magazyn
              </button>
            </div>
          )}
        </div>
      )}

      {/* Core KPIs */}
      <div className={`grid grid-cols-2 ${isMechanic ? 'lg:grid-cols-2' : 'lg:grid-cols-4'} gap-3 sm:gap-4`}>
        {/* Kafel wyróżniony — ciemny, z poświatą marki */}
        <button
          type="button"
          onClick={() => setCurrentView('orders')}
          className="group relative overflow-hidden text-left rounded-2xl p-4 sm:p-5 bg-gradient-to-br from-ink-800 via-ink-900 to-ink-950 text-white shadow-lift ring-1 ring-white/5 transition-transform hover:-translate-y-0.5"
        >
          <span className="pointer-events-none absolute -right-10 -top-12 w-40 h-40 rounded-full bg-brand-500/30 blur-3xl transition-opacity group-hover:opacity-80" />
          <div className="relative flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Auta w serwisie</span>
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-glow">
              <Wrench className="w-4 h-4 text-white" />
            </span>
          </div>
          <div className="relative text-3xl sm:text-4xl font-black font-mono mt-2 tracking-tight">{activeOrders.length}</div>
          <div className="relative text-xs text-slate-400 mt-1">
            <span className="text-emerald-400 font-bold">{readyOrders.length}</span>{' '}
            {pluralizePl(readyOrders.length, 'gotowe do wydania', 'gotowe do wydania', 'gotowych do wydania')}
          </div>
        </button>

        <StatTile
          label="Podnośniki"
          icon={Car}
          tone="sky"
          onClick={() => setCurrentView('bays')}
          value={
            <>
              {occupiedBaysCount} <span className="text-base text-slate-400">/ {bays.length}</span>
            </>
          }
          hint={`${freeBaysCount} ${pluralizePl(freeBaysCount, 'stanowisko wolne', 'stanowiska wolne', 'stanowisk wolnych')}`}
          progress={bays.length ? occupiedBaysCount / bays.length : 0}
        />

        {!isMechanic && (
          <>
            <StatTile
              label="Do rozliczenia"
              icon={Wallet}
              tone="amber"
              onClick={() => setCurrentView('orders')}
              value={formatCurrency(unpaidTotal)}
              valueClassName="text-amber-700"
              hint={`${unpaidOrders.length} ${pluralizePl(unpaidOrders.length, 'nieopłacone zlecenie', 'nieopłacone zlecenia', 'nieopłaconych zleceń')}`}
            />

            <StatTile
              label="Obrót łączny"
              icon={TrendingUp}
              tone="emerald"
              onClick={() => setCurrentView('reports')}
              value={formatCurrency(totalRevenue)}
              valueClassName="text-emerald-700"
              hint={`Robocizna: ${formatCurrency(totalLabor)}`}
            />
          </>
        )}
      </div>

      {/* Main Split: Active Cars Table (8 cols) + Live Bays & Team (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT: All Active Repairs in 1 clear list with 1-click status change & phone call */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-base text-slate-900">
                Auta na warsztacie ({activeOrders.length})
              </h2>
            </div>
            <button
              onClick={() => setCurrentView('orders')}
              className="text-xs font-bold text-brand-600 hover:text-brand-700 flex items-center gap-1 shrink-0"
            >
              <span>Wszystkie</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Brak aktywnych zleceń. Kliknij „Przyjmij pojazd”, aby dodać pierwsze auto.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {activeOrders.map(order => {
                const vehicle = getVehicle(order.vehicleId);
                const customer = getCustomer(order.customerId);
                const mechanic = getMechanic(order.assignedMechanicId);
                const bay = getBay(order.repairBayId);
                const statusMeta = STATUS_CONFIG[order.status];
                const priorityMeta = PRIORITY_CONFIG[order.priority];

                return (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrderId(order.id)}
                    className="p-4 sm:p-5 hover:bg-slate-50/90 transition-colors cursor-pointer space-y-3.5"
                  >
                    {/* ROW 1: JAKIE AUTO (Plate + Make/Model + Order No + Status) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-wrap min-w-0">
                        {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="md" />}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-base text-slate-900">
                              {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Pojazd'}
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-400">
                              {order.orderNumber}
                            </span>
                            {order.priority === 'pilny' && (
                              <span className={`text-[11px] px-2 py-0.5 rounded-full border ${priorityMeta.badge}`}>
                                PILNY
                              </span>
                            )}
                            {order.customerApproved && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3 h-3" /> Zaakceptowano
                              </span>
                            )}
                          </div>
                          {vehicle && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {vehicle.year} r. {vehicle.engine && `• ${vehicle.engine}`} • {vehicle.fuelType} •{' '}
                              <span className="font-mono font-semibold text-slate-700">
                                {order.inspection.mileageIn.toLocaleString('pl-PL')} km
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={order.status}
                          onChange={(e) => void setOrderStatus(order.id, e.target.value as OrderStatus)}
                          className={`text-xs font-bold rounded-xl px-3 py-1.5 border cursor-pointer focus:outline-none ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
                        >
                          {(Object.keys(STATUS_CONFIG) as OrderStatus[]).map(st => (
                            <option key={st} value={st} className="bg-white text-slate-900">
                              {STATUS_CONFIG[st].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* ROW 2: CLEAR 3-BOX DIVISION (GDZIE/KTO | CO ROBIMY / CO ZROBIONO | KOSZT I AKCJE) */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                      {/* Box A: GDZIE I KTO */}
                      <div className="md:col-span-4 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          Gdzie stoi • Kto robi • Klient
                        </div>
                        <div className="flex items-center gap-1.5 font-bold text-sky-700">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate" title={bay ? bay.name : 'Na parkingu — czeka na stanowisko'}>{bay ? bay.name : 'Na parkingu'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Wrench className="w-3.5 h-3.5 text-brand-600 shrink-0" />
                          <span className="truncate">{mechanic ? mechanic.name : 'Nieprzypisany mechanik'}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-1 border-t border-slate-200/80">
                          <span className="font-bold text-slate-800 truncate max-w-full" title={customer?.name}>{customer?.name}</span>
                          {customer?.phone && (
                            <a
                              href={`tel:${customer.phone.replace(/\s+/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-brand-600 hover:underline font-bold shrink-0"
                            >
                              <Phone className="w-3 h-3" />
                              {customer.phone}
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Box B: CO DO ZROBIENIA / CO ZROBIONO */}
                      <div className="md:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          {order.workPerformed ? 'Co zostało zrobione' : 'Zakres naprawy / Diagnoza'}
                        </div>
                        <p className="text-xs text-slate-800 font-medium leading-relaxed line-clamp-2">
                          {order.workPerformed || order.description}
                        </p>
                        {order.diagnosis && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 pt-1 border-t border-slate-200/80">
                            <strong className="text-slate-700">Diagnoza:</strong> {order.diagnosis}
                          </p>
                        )}
                      </div>

                      {/* Box C: ROZLICZENIE I RAPORT DLA KLIENTA */}
                      <div
                        className="md:col-span-3 bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between md:block md:text-right">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            Kosztorys brutto
                          </div>
                          <div>
                            <div className="font-mono font-black text-base text-slate-900">
                              {formatCurrency(order.grandTotal)}
                            </div>
                            <span className={`text-[11px] font-bold ${order.paymentStatus === 'oplacone' ? 'text-emerald-600' : 'text-amber-600'}`}>
                              {order.paymentStatus === 'oplacone' ? '● Opłacone' : '● Do rozliczenia'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1 border-t border-slate-200/80">
                          <button
                            onClick={() => setClientReportOrderId(order.id)}
                            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] whitespace-nowrap transition-colors"
                            title="Pokaż czytelny raport wykonanych prac klientowi"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Dla klienta</span>
                          </button>
                          <button
                            onClick={() => setPrintingOrderId(order.id)}
                            className="p-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-lg"
                            title="Drukuj A4"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setSelectedOrderId(order.id)}
                            className="p-1.5 bg-white hover:bg-orange-50 border border-slate-200 text-brand-600 rounded-lg"
                            title="Edytuj zlecenie"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Live Lifts + Mechanics Workload + Low Stock */}
        <div className="xl:col-span-4 space-y-5">
          {/* Live Lifts / Bays */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Car className="w-4 h-4 text-sky-600" />
                Stanowiska na żywo
              </h3>
              <button
                onClick={() => setCurrentView('bays')}
                className="text-xs font-bold text-sky-600 hover:text-sky-700"
              >
                Zarządzaj
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {bays.map(bay => {
                const activeOrder = orders.find(
                  o => o.id === bay.currentOrderId || (o.repairBayId === bay.id && o.status !== 'zakonczone')
                );
                const vehicle = activeOrder ? getVehicle(activeOrder.vehicleId) : undefined;
                const isMaintenance = bay.status === 'konserwacja';
                const isOccupied = !isMaintenance && (bay.status === 'zajete' || !!activeOrder);

                return (
                  <div
                    key={bay.id}
                    onClick={() => activeOrder && setSelectedOrderId(activeOrder.id)}
                    className={`p-3.5 flex items-center justify-between gap-2 text-xs ${
                      activeOrder ? 'hover:bg-slate-50 cursor-pointer' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{bay.name}</div>
                      {isMaintenance ? (
                        <div className="text-[11px] text-amber-600 mt-0.5">Wyłączone (serwis/konserwacja)</div>
                      ) : isOccupied && vehicle ? (
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {vehicle.make} {vehicle.model} • <span className="font-mono font-bold text-slate-700">{vehicle.plateNumber}</span>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 mt-0.5">Wolne</div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        isMaintenance
                          ? 'bg-slate-100 text-slate-600 border-slate-300'
                          : isOccupied
                          ? 'bg-orange-50 text-orange-700 border-orange-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {isMaintenance ? 'Konserwacja' : isOccupied ? 'Zajęte' : 'Wolne'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mechanics Workload */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-brand-600" />
                Obłożenie mechaników
              </h3>
              {!isMechanic && (
                <button
                  onClick={() => setCurrentView('reports')}
                  className="text-xs font-bold text-brand-600 hover:text-brand-700"
                >
                  Raport
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {mechanics.map(m => {
                const count = activeOrders.filter(o => o.assignedMechanicId === m.id).length;
                return (
                  <div key={m.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                        style={{ backgroundColor: m.color }}
                      >
                        {m.name.split(' ').map(s => s[0]).join('')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 truncate">{m.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{m.role}</div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                      {count} {pluralizePl(count, 'auto', 'auta', 'aut')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Service Reminders Panel */}
      <RemindersPanel />
    </div>
  );
};
