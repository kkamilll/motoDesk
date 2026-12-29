import React, { useState } from 'react';
import { trackingUrl } from '../../paths';
import { useWorkshop } from '../../context/WorkshopContext';
import type { OrderStatus } from '../../types/workshop';
import { DiagnosisTab } from './details/DiagnosisTab';
import { EstimateTab } from './details/EstimateTab';
import { InspectionTab } from './details/InspectionTab';
import { useEscapeKey } from '../../hooks';
import { LicensePlate } from '../Common/LicensePlate';
import { formatDate, STATUS_CONFIG } from '../../utils/formatters';
import {
  X,
  Printer,
  Trash2,
  CheckCircle2,
  User,
  Car,
  FileText,
  DollarSign,
  ShieldCheck,
  Link2,
  ArrowRight,
  Phone,
  ClipboardCheck
} from 'lucide-react';

const STATUS_FLOW: OrderStatus[] = [
  'nowe',
  'diagnoza',
  'czesci',
  'w_trakcie',
  'kontrola',
  'gotowe',
  'zakonczone'
];

const NEXT_STEP_LABEL: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  nowe: { next: 'diagnoza', label: 'Rozpocznij diagnozę' },
  diagnoza: { next: 'czesci', label: 'Zamów części / Wycena' },
  czesci: { next: 'w_trakcie', label: 'Rozpocznij naprawę' },
  w_trakcie: { next: 'kontrola', label: 'Kontrola jakości' },
  kontrola: { next: 'gotowe', label: 'Gotowe do odbioru' },
  gotowe: { next: 'zakonczone', label: 'Wydaj auto i zakończ' }
};

export const OrderDetailsModal: React.FC = () => {
  const {
    selectedOrderId,
    setSelectedOrderId,
    orders,
    updateOrder,
    deleteOrder,
    setOrderStatus,
    getCustomer,
    getVehicle,
    mechanics,
    bays,
    setPrintingOrderId,
    setClientReportOrderId,
    showToast,
    canManage
  } = useWorkshop();

  const [activeTab, setActiveTab] = useState<'kalkulacja' | 'inspekcja' | 'diagnoza'>('kalkulacja');

  useEscapeKey(() => setSelectedOrderId(null), selectedOrderId !== null);

  if (!selectedOrderId) return null;
  const order = orders.find(o => o.id === selectedOrderId);
  if (!order) return null;

  const customer = getCustomer(order.customerId);
  const vehicle = getVehicle(order.vehicleId);
  const currentStepIdx = STATUS_FLOW.indexOf(order.status);
  const nextStep = NEXT_STEP_LABEL[order.status];

  const handleDelete = async () => {
    if (window.confirm(`Czy na pewno usunąć zlecenie ${order.orderNumber}? Tej operacji nie można cofnąć.`)) {
      await deleteOrder(order.id);
    }
  };

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white border-0 sm:border border-slate-200 rounded-none sm:rounded-3xl w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-black text-base sm:text-lg text-slate-900">{order.orderNumber}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${STATUS_CONFIG[order.status].bg} ${STATUS_CONFIG[order.status].text} ${STATUS_CONFIG[order.status].border}`}>
                {STATUS_CONFIG[order.status].label}
              </span>
              {order.customerApproved && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Zaakceptowano online
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2">
              <span>Przyjęto: {formatDate(order.createdAt)}</span>
              <span>•</span>
              <span>Kod klienta: <strong className="font-mono text-sky-700">{order.trackingCode}</strong></span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              onClick={() => {
                setSelectedOrderId(null);
                setClientReportOrderId(order.id);
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
              title="Otwórz przejrzysty raport dla klienta (do pokazania na ekranie)"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Pokaż klientowi</span>
            </button>
            <button
              onClick={() => {
                const url = trackingUrl(order.trackingCode);
                navigator.clipboard?.writeText(url).then(() => {
                  showToast(`Skopiowano link dla klienta: ${order.trackingCode}`);
                }).catch(() => {
                  window.prompt('Link do statusu naprawy dla klienta:', url);
                });
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold rounded-xl transition-all"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Link dla klienta</span>
            </button>
            <button
              onClick={() => setPrintingOrderId(order.id)}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-all"
            >
              <Printer className="w-3.5 h-3.5 text-brand-600" />
              <span className="hidden sm:inline">Drukuj A4</span>
            </button>
            {canManage && (
              <button
                onClick={() => void handleDelete()}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                title="Usuń zlecenie"
                aria-label="Usuń zlecenie"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setSelectedOrderId(null)}
              aria-label="Zamknij"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Guided Step-by-Step Workshop Workflow Bar (NO overlapping buttons!) */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1.5">
              <span>Postęp naprawy: Etap {currentStepIdx + 1} z {STATUS_FLOW.length}</span>
              <span className="text-slate-800">{STATUS_CONFIG[order.status].label}</span>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {STATUS_FLOW.map((st, idx) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => void setOrderStatus(order.id, st)}
                  title={STATUS_CONFIG[st].label}
                  className={`h-2 rounded-full transition-all ${
                    idx < currentStepIdx
                      ? 'bg-emerald-500'
                      : idx === currentStepIdx
                      ? 'bg-brand-600'
                      : 'bg-slate-200 hover:bg-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0">
            <select
              value={order.status}
              onChange={(e) => void setOrderStatus(order.id, e.target.value as OrderStatus)}
              className="flex-1 md:flex-initial bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-800 focus:border-brand-500"
            >
              {STATUS_FLOW.map(st => (
                <option key={st} value={st}>{STATUS_CONFIG[st].label}</option>
              ))}
            </select>

            {nextStep && (
              <button
                type="button"
                onClick={() => {
                  void setOrderStatus(order.id, nextStep.next).then(() =>
                    showToast(`Zmieniono etap na: ${STATUS_CONFIG[nextStep.next].label}`)
                  );
                }}
                className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all whitespace-nowrap"
              >
                <span>{nextStep.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Vehicle, Customer & Dispatch Bar */}
        <div className="p-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 md:grid-cols-[1fr_1fr_1.35fr] gap-4 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-brand-600 shrink-0">
              <Car className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900 truncate">
                {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Nieznany pojazd'}
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
                <span className="text-[11px] text-slate-500 font-mono">
                  {order.inspection.mileageIn.toLocaleString('pl-PL')} km
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-slate-900 truncate">{customer?.name}</div>
              {customer?.phone && (
                <a href={`tel:${customer.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1 text-brand-600 font-semibold hover:underline">
                  <Phone className="w-3 h-3" /> {customer.phone}
                </a>
              )}
              {customer?.isCompany && customer.nip && (
                <div className="text-[11px] text-slate-500 font-mono">NIP: {customer.nip}</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Mechanik</label>
              <select
                value={order.assignedMechanicId || ''}
                onChange={(e) => void updateOrder(order.id, { assignedMechanicId: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-900 text-xs font-medium focus:border-brand-500"
              >
                <option value="">-- Brak --</option>
                {mechanics.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Stanowisko</label>
              <select
                value={order.repairBayId || ''}
                onChange={(e) => void updateOrder(order.id, { repairBayId: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-900 text-xs font-medium focus:border-brand-500"
              >
                <option value="">-- Brak --</option>
                {bays.map(b => (
                  <option
                    key={b.id}
                    value={b.id}
                    disabled={b.id !== order.repairBayId && b.status !== 'wolne'}
                  >
                    {b.name}
                    {b.id !== order.repairBayId && b.status !== 'wolne' ? ` (${b.status === 'zajete' ? 'zajęte' : 'konserwacja'})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-2">
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Planowany odbiór</label>
              <input
                type="date"
                value={(order.estimatedCompletionDate || '').slice(0, 10)}
                onChange={(e) =>
                  void updateOrder(order.id, {
                    estimatedCompletionDate: e.target.value ? `${e.target.value}T16:00:00` : ''
                  })
                }
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-900 text-xs font-medium focus:border-brand-500"
              />
            </div>
          </div>
        </div>

        {/* Step-ordered Navigation Tabs */}
        <div className="shrink-0 px-4 border-b border-slate-200 flex gap-2 sm:gap-5 text-xs font-bold overflow-x-auto bg-white">
          <button
            onClick={() => setActiveTab('inspekcja')}
            className={`py-3 shrink-0 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'inspekcja'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>1. Przyjęcie & Protokół ({order.inspection.damages.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('diagnoza')}
            className={`py-3 shrink-0 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'diagnoza'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>2. Usterki & Diagnoza</span>
          </button>

          <button
            onClick={() => setActiveTab('kalkulacja')}
            className={`py-3 shrink-0 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'kalkulacja'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>3. Kosztorys & Rozliczenie ({order.laborItems.length + order.partItems.length})</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-5 bg-slate-50/40">
          {activeTab === 'kalkulacja' && <EstimateTab key={order.id} order={order} />}

          {activeTab === 'diagnoza' && <DiagnosisTab key={order.id} order={order} />}

          {activeTab === 'inspekcja' && <InspectionTab key={order.id} order={order} />}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">
            Zmiany zapisują się automatycznie.
          </span>
          <button
            onClick={() => setSelectedOrderId(null)}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors"
          >
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
};
