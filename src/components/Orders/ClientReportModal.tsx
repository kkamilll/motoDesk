import React from 'react';
import { trackingUrl } from '../../paths';
import { useWorkshop } from '../../context/WorkshopContext';
import { useEscapeKey } from '../../hooks';
import { LicensePlate } from '../Common/LicensePlate';
import { formatCurrency, formatDate, STATUS_CONFIG } from '../../utils/formatters';
import {
  X,
  Printer,
  Link2,
  CheckCircle2,
  Wrench,
  Package,
  ClipboardCheck,
  AlertCircle,
  Sparkles,
  Car
} from 'lucide-react';

export const ClientReportModal: React.FC = () => {
  const {
    clientReportOrderId,
    setClientReportOrderId,
    orders,
    getVehicle,
    getCustomer,
    getMechanic,
    settings,
    setPrintingOrderId,
    showToast
  } = useWorkshop();

  useEscapeKey(() => setClientReportOrderId(null), clientReportOrderId !== null);

  if (!clientReportOrderId) return null;
  const order = orders.find(o => o.id === clientReportOrderId);
  if (!order) return null;

  const vehicle = getVehicle(order.vehicleId);
  const customer = getCustomer(order.customerId);
  const mechanic = getMechanic(order.assignedMechanicId);
  const statusMeta = STATUS_CONFIG[order.status];
  const vatRate = settings.vatRate;
  const netTotal = order.grandTotal / (1 + vatRate / 100);

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-slate-900/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white border-0 sm:border border-slate-200 rounded-none sm:rounded-3xl w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Presentation Header */}
        <div className="bg-slate-900 text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-brand-500 flex items-center justify-center text-white shrink-0 shadow-lg">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                Podsumowanie naprawy dla Klienta
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white truncate">
                {settings.workshopName} - {order.orderNumber}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                const url = trackingUrl(order.trackingCode);
                navigator.clipboard?.writeText(url).then(() => {
                  showToast(`Skopiowano link dla klienta: ${order.trackingCode}`);
                }).catch(() => {
                  window.prompt('Link dla klienta:', url);
                });
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold rounded-xl transition-colors"
            >
              <Link2 className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Kopiuj link online</span>
            </button>
            <button
              onClick={() => {
                setClientReportOrderId(null);
                setPrintingOrderId(order.id);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-xl transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Drukuj A4</span>
            </button>
            <button
              onClick={() => setClientReportOrderId(null)}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Report Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 bg-[#F8FAFC]">
          {/* VEHICLE CARD */}
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                <Car className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h3 className="text-lg font-black text-slate-900">
                    {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Pojazd'}
                  </h3>
                  {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="md" />}
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {vehicle && <span>Rocznik: <strong className="text-slate-700">{vehicle.year}</strong></span>}
                  {vehicle && <span>Silnik: <strong className="text-slate-700">{vehicle.engine}</strong></span>}
                  <span>Przebieg: <strong className="font-mono text-slate-800">{order.inspection.mileageIn.toLocaleString('pl-PL')} km</strong></span>
                  {customer && <span>Klient: <strong className="text-slate-700">{customer.name}</strong></span>}
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}>
                <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
                {statusMeta.label}
              </span>
              <div className="text-[11px] text-slate-400 mt-1">
                Mechanik: <strong className="text-slate-600">{mechanic?.name || 'Zespół serwisu'}</strong>
              </div>
            </div>
          </div>

          {/* 1. Z CZYM PRZYJECHAŁO + 2. DIAGNOZA */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5 shadow-sm">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-brand-600" />
                1. Zgłoszone objawy i cel wizyty
              </div>
              <p className="text-sm text-slate-800 font-medium leading-relaxed">{order.description}</p>
              {order.customerIssues.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {order.customerIssues.map((issue, i) => (
                    <li key={i} className="text-xs text-slate-600 flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                      <span>{issue}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5 shadow-sm">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-sky-600" />
                2. Wynik diagnozy i weryfikacji
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {order.diagnosis || 'Diagnoza w trakcie uzupełniania przez mechanika.'}
              </p>
            </div>
          </div>

          {/* 3. SZCZEGÓŁOWY OPIS CO ZOSTAŁO ZROBIONE */}
          <div className="bg-white border-2 border-emerald-200 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                3. Co dokładnie zostało wykonane
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                Aktualizacja: {formatDate(order.updatedAt)}
              </span>
            </div>

            <p className="text-sm text-slate-800 leading-relaxed bg-emerald-50/60 border border-emerald-100 rounded-xl p-4">
              {order.workPerformed ||
                (order.laborItems.length > 0
                  ? 'Wykonano poniższy zakres prac serwisowych oraz wymianę wskazanych podzespołów.'
                  : 'Prace serwisowe w toku - szczegółowy opis pojawi się po zakończeniu naprawy.')}
            </p>

            {/* Executed Services & Replaced Parts Side-by-Side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-brand-600" />
                  Wykonane czynności ({order.laborItems.length})
                </div>
                {order.laborItems.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">Brak pozycji robocizny</div>
                ) : (
                  <div className="space-y-1.5">
                    {order.laborItems.map(l => (
                      <div key={l.id} className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                        <span className="text-slate-800 font-medium">{l.description}</span>
                        <span className="font-mono font-bold text-slate-900 shrink-0">{formatCurrency(l.total)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-sky-600" />
                  Zamontowane części i materiały ({order.partItems.length})
                </div>
                {order.partItems.length === 0 ? (
                  <div className="text-xs text-slate-400 italic">Brak wymienionych części</div>
                ) : (
                  <div className="space-y-1.5">
                    {order.partItems.map(p => (
                      <div key={p.id} className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                        <span className="text-slate-800 font-medium">
                          {p.name} <span className="text-slate-500">({p.quantity} szt.)</span>
                        </span>
                        <span className="font-mono font-bold text-slate-900 shrink-0">{formatCurrency(p.total)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. ZALECENIA PO NAPRAWIE */}
          {order.recommendations && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                4. Zalecenia warsztatu dla kierowcy
              </div>
              <p className="text-sm text-amber-950 leading-relaxed">{order.recommendations}</p>
            </div>
          )}

          {/* 5. PODSUMOWANIE KOSZTÓW */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs">
              <div className="text-slate-400">
                Robocizna: <strong className="text-white font-mono">{formatCurrency(order.totalLabor)}</strong> • Części: <strong className="text-white font-mono">{formatCurrency(order.totalParts)}</strong>
              </div>
              <div className="text-slate-400">
                Status rozliczenia:{' '}
                <strong className={order.paymentStatus === 'oplacone' ? 'text-emerald-400' : 'text-amber-400'}>
                  {order.paymentStatus === 'oplacone' ? 'OPŁACONE' : 'DO ROZLICZENIA'}
                </strong>
              </div>
            </div>

            <div className="sm:text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">Razem brutto</div>
              <div className="text-2xl font-black font-mono text-orange-400">{formatCurrency(order.grandTotal)}</div>
              <div className="text-[11px] text-slate-400 font-mono">
                Netto: {formatCurrency(netTotal)} (VAT {vatRate}%)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
