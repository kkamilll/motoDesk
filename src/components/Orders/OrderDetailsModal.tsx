import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { OrderStatus, LaborItem, OrderPartItem } from '../../types/workshop';
import { WorkTimer } from './WorkTimer';
import { OrderPhotos } from './OrderPhotos';
import { LicensePlate } from '../Common/LicensePlate';
import { CarDiagram } from '../Inspection/CarDiagram';
import { formatCurrency, formatDate, STATUS_CONFIG } from '../../utils/formatters';
import {
  X,
  Printer,
  Trash2,
  Plus,
  CheckCircle2,
  Wrench,
  Package,
  User,
  Car,
  FileText,
  DollarSign,
  Fuel,
  ShieldCheck,
  Link2,
  ArrowRight,
  Phone,
  ClipboardCheck,
  Bell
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
    addReminder,
    getCustomer,
    getVehicle,
    mechanics,
    bays,
    inventory,
    settings,
    setPrintingOrderId,
    setClientReportOrderId,
    showToast,
    currentUser
  } = useWorkshop();
  const canEditPayment = currentUser?.role !== 'mechanik';

  const [activeTab, setActiveTab] = useState<'kalkulacja' | 'inspekcja' | 'diagnoza'>('kalkulacja');

  // Labor form
  const [newLaborDesc, setNewLaborDesc] = useState('');
  const [newLaborHours, setNewLaborHours] = useState('1.0');
  const [newLaborRate, setNewLaborRate] = useState(() => String(settings.defaultHourlyRate || 180));

  // Part form
  const [newPartName, setNewPartName] = useState('');
  const [newPartQty, setNewPartQty] = useState('1');
  const [newPartPrice, setNewPartPrice] = useState('');
  const [selectedInventoryId, setSelectedInventoryId] = useState('');

  if (!selectedOrderId) return null;
  const order = orders.find(o => o.id === selectedOrderId);
  if (!order) return null;

  const customer = getCustomer(order.customerId);
  const vehicle = getVehicle(order.vehicleId);
  const currentStepIdx = STATUS_FLOW.indexOf(order.status);
  const nextStep = NEXT_STEP_LABEL[order.status];
  const vatRate = settings.vatRate || 23;

  const handleInventorySelect = (id: string) => {
    setSelectedInventoryId(id);
    if (!id) return;
    const invItem = inventory.find(i => i.id === id);
    if (invItem) {
      setNewPartName(invItem.name);
      setNewPartPrice(invItem.sellPrice.toString());
    }
  };

  const handleAddLabor = async () => {
    if (!newLaborDesc.trim()) return;
    const hours = parseFloat(newLaborHours) || 1;
    const rate = parseFloat(newLaborRate) || settings.defaultHourlyRate || 180;
    const newItem: LaborItem = {
      id: `l-${Date.now()}`,
      description: newLaborDesc.trim(),
      hours,
      ratePerHour: rate,
      total: Math.round(hours * rate * 100) / 100
    };
    await updateOrder(order.id, { laborItems: [...order.laborItems, newItem] });
    setNewLaborDesc('');
    setNewLaborHours('1.0');
    showToast('Dodano usługę do kosztorysu.');
  };

  const removeLabor = async (id: string) => {
    await updateOrder(order.id, {
      laborItems: order.laborItems.filter(l => l.id !== id)
    });
  };

  const handleAddPart = async () => {
    if (!newPartName.trim()) return;
    const qty = Math.max(1, parseFloat(newPartQty) || 1);
    const price = parseFloat(newPartPrice) || 0;
    const newItem: OrderPartItem = {
      id: `p-${Date.now()}`,
      partId: selectedInventoryId || undefined,
      name: newPartName.trim(),
      quantity: qty,
      unitPrice: price,
      total: Math.round(qty * price * 100) / 100,
      status: selectedInventoryId ? 'magazyn' : 'zamowione'
    };

    await updateOrder(order.id, { partItems: [...order.partItems, newItem] });
    if (selectedInventoryId) {
      showToast(`Dodano część i zdjęto ${qty} szt. z magazynu.`);
    } else {
      showToast('Dodano część do kosztorysu.');
    }

    setNewPartName('');
    setNewPartQty('1');
    setNewPartPrice('');
    setSelectedInventoryId('');
  };

  const removePart = async (part: OrderPartItem) => {
    await updateOrder(order.id, {
      partItems: order.partItems.filter(p => p.id !== part.id)
    });
    if (part.partId) {
      showToast(`Zwrócono ${part.quantity} szt. na magazyn.`, 'info');
    }
  };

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
                const url = `${window.location.origin}/status/${order.trackingCode}`;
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
            <button
              onClick={() => void handleDelete()}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
              title="Usuń zlecenie"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setSelectedOrderId(null)}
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
                  void setOrderStatus(order.id, nextStep.next);
                  showToast(`Zmieniono etap na: ${STATUS_CONFIG[nextStep.next].label}`);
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
                <div className="text-[10px] text-slate-500 font-mono">NIP: {customer.nip}</div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Mechanik</label>
              <select
                value={order.assignedMechanicId || ''}
                onChange={(e) => void updateOrder(order.id, { assignedMechanicId: e.target.value || undefined })}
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
                onChange={(e) => void updateOrder(order.id, { repairBayId: e.target.value || undefined })}
                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-900 text-xs font-medium focus:border-brand-500"
              >
                <option value="">-- Brak --</option>
                {bays.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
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
        <div className="px-4 border-b border-slate-200 flex gap-2 sm:gap-5 text-xs font-bold overflow-x-auto bg-white">
          <button
            onClick={() => setActiveTab('inspekcja')}
            className={`py-3 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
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
            className={`py-3 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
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
            className={`py-3 flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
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
          {/* TAB: KALKULACJA */}
          {activeTab === 'kalkulacja' && (
            <div className="space-y-5">
              <WorkTimer order={order} />

              {/* LABOR */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-brand-600" />
                    <h4 className="font-bold text-sm text-slate-900">Robocizna / Usługi Serwisowe</h4>
                  </div>
                  <span className="font-mono font-extrabold text-sm text-brand-600">
                    Suma: {formatCurrency(order.totalLabor)}
                  </span>
                </div>

                <div className="space-y-2">
                  {order.laborItems.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
                      Brak pozycji robocizny. Dodaj wykonane usługi poniżej.
                    </div>
                  ) : (
                    order.laborItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                      >
                        <div className="font-semibold text-slate-800 break-words min-w-0 flex-1">{item.description}</div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 text-slate-600 font-mono shrink-0">
                          <span>{item.hours} rbh × {formatCurrency(item.ratePerHour)}</span>
                          <span className="font-extrabold text-slate-900 min-w-[78px] text-right">
                            {formatCurrency(item.total)}
                          </span>
                          <button
                            onClick={() => void removeLabor(item.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Usuń usługę"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Labor Form */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-3 border-t border-slate-200">
                  <input
                    type="text"
                    placeholder="Opis usługi (np. Wymiana oleju i filtrów)..."
                    value={newLaborDesc}
                    onChange={(e) => setNewLaborDesc(e.target.value)}
                    className="md:col-span-6 bg-slate-50 border border-slate-300 text-xs sm:text-sm px-3 py-2 rounded-xl text-slate-900 focus:bg-white focus:border-brand-500"
                  />
                  <div className="grid grid-cols-2 md:col-span-4 gap-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        value={newLaborHours}
                        onChange={(e) => setNewLaborHours(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 text-xs sm:text-sm px-2 py-2 rounded-xl text-slate-900 font-mono text-center"
                      />
                      <span className="text-xs text-slate-500 shrink-0">rbh</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="10"
                        min="0"
                        value={newLaborRate}
                        onChange={(e) => setNewLaborRate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 text-xs sm:text-sm px-2 py-2 rounded-xl text-slate-900 font-mono text-center"
                      />
                      <span className="text-xs text-slate-500 shrink-0">zł/h</span>
                    </div>
                  </div>
                  <button
                    onClick={() => void handleAddLabor()}
                    className="md:col-span-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center justify-center gap-1 transition-colors"
                  >
                    <Plus className="w-4 h-4" /> Dodaj
                  </button>
                </div>
              </div>

              {/* PARTS */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-sky-600" />
                    <h4 className="font-bold text-sm text-slate-900">Części i Materiały</h4>
                  </div>
                  <span className="font-mono font-extrabold text-sm text-sky-700">
                    Suma: {formatCurrency(order.totalParts)}
                  </span>
                </div>

                <div className="space-y-2">
                  {order.partItems.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
                      Brak przypisanych części. Wybierz z magazynu (stan zejdzie automatycznie) lub wpisz ręcznie.
                    </div>
                  ) : (
                    order.partItems.map((part) => (
                      <div
                        key={part.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-800 break-words">{part.name}</div>
                          <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-bold mt-1 border ${
                            part.status === 'magazyn'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : part.status === 'zamowione'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                            {part.status === 'magazyn' ? 'Z magazynu (zdjęto ze stanu)' : part.status === 'zamowione' ? 'Zamówione z hurtowni' : 'Dostarczone'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 text-slate-600 font-mono shrink-0">
                          <span>{part.quantity} szt. × {formatCurrency(part.unitPrice)}</span>
                          <span className="font-extrabold text-slate-900 min-w-[78px] text-right">
                            {formatCurrency(part.total)}
                          </span>
                          <button
                            onClick={() => void removePart(part)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Usuń część"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Part Form */}
                <div className="space-y-2.5 pt-3 border-t border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600 shrink-0">Wybierz z magazynu:</span>
                    <select
                      value={selectedInventoryId}
                      onChange={(e) => handleInventorySelect(e.target.value)}
                      className="bg-slate-50 border border-slate-300 text-xs sm:text-sm rounded-xl px-3 py-2 text-slate-900 flex-1 min-w-0"
                    >
                      <option value="">-- Wpisz ręcznie lub wybierz z magazynu --</option>
                      {inventory.map(item => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.stockQuantity} {item.unit} — {formatCurrency(item.sellPrice)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      placeholder="Nazwa części (np. Klocki hamulcowe przód)..."
                      value={newPartName}
                      onChange={(e) => setNewPartName(e.target.value)}
                      className="md:col-span-6 bg-slate-50 border border-slate-300 text-xs sm:text-sm px-3 py-2 rounded-xl text-slate-900 focus:bg-white focus:border-sky-500"
                    />
                    <div className="grid grid-cols-2 md:col-span-4 gap-2">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          value={newPartQty}
                          onChange={(e) => setNewPartQty(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 text-xs sm:text-sm px-2 py-2 rounded-xl text-slate-900 font-mono text-center"
                        />
                        <span className="text-xs text-slate-500 shrink-0">szt.</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Cena"
                          value={newPartPrice}
                          onChange={(e) => setNewPartPrice(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 text-xs sm:text-sm px-2 py-2 rounded-xl text-slate-900 font-mono text-center"
                        />
                        <span className="text-xs text-slate-500 shrink-0">zł</span>
                      </div>
                    </div>
                    <button
                      onClick={() => void handleAddPart()}
                      className="md:col-span-2 bg-sky-600 hover:bg-sky-700 text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-4 h-4" /> Dodaj
                    </button>
                  </div>
                </div>
              </div>

              {/* TOTALS & PAYMENT */}
              <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Status płatności</label>
                    <select
                      value={order.paymentStatus}
                      onChange={(e) => void updateOrder(order.id, { paymentStatus: e.target.value as any })}
                      disabled={!canEditPayment}
                      title={canEditPayment ? undefined : 'Płatności rozlicza doradca lub administrator'}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value="nieoplacone">Nieopłacone</option>
                      <option value="czesciowo">Częściowo opłacone</option>
                      <option value="oplacone">Opłacone całkowicie</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">Forma płatności</label>
                    <select
                      value={order.paymentMethod || 'karta'}
                      onChange={(e) => void updateOrder(order.id, { paymentMethod: e.target.value as any })}
                      disabled={!canEditPayment}
                      title={canEditPayment ? undefined : 'Płatności rozlicza doradca lub administrator'}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <option value="karta">Karta płatnicza</option>
                      <option value="gotowka">Gotówka</option>
                      <option value="przelew">Przelew (FV)</option>
                    </select>
                  </div>
                </div>

                <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200">
                  <div className="text-xs font-bold text-slate-500 uppercase">Łącznie brutto:</div>
                  <div className="text-2xl font-black font-mono text-brand-600">
                    {formatCurrency(order.grandTotal)}
                  </div>
                  <div className="text-xs text-slate-500 font-mono">
                    Netto: {formatCurrency(order.grandTotal / (1 + vatRate / 100))} (VAT {vatRate}%)
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: DIAGNOZA */}
          {activeTab === 'diagnoza' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Powód wizyty / Opis zlecenia:
                </label>
                <textarea
                  rows={3}
                  value={order.description}
                  onChange={(e) => void updateOrder(order.id, { description: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Objawy zgłoszone przez klienta:
                </label>
                <div className="space-y-1.5">
                  {order.customerIssues.map((issue, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                      <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />
                      <span>{issue}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Wynik diagnozy mechanika (widoczny również na stronie klienta):
                </label>
                <textarea
                  rows={3}
                  placeholder="Wpisz wynik weryfikacji, kody błędów OBD2, wykryte luzy/zużycie..."
                  value={order.diagnosis || ''}
                  onChange={(e) => void updateOrder(order.id, { diagnosis: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-emerald-700 block mb-1.5">
                  Szczegółowy opis wykonanych prac (pokazywany klientowi przy odbiorze i na wydruku):
                </label>
                <textarea
                  rows={4}
                  placeholder="Opisz dokładnie krok po kroku co zostało wymienione, oczyszczone, wyregulowane i sprawdzone..."
                  value={order.workPerformed || ''}
                  onChange={(e) => void updateOrder(order.id, { workPerformed: e.target.value })}
                  className="w-full bg-emerald-50/40 border border-emerald-300 rounded-xl p-3 text-sm text-slate-900 focus:bg-white focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-amber-800 block mb-1.5">
                  Zalecenia dla kierowcy po naprawie (np. kolejny przegląd, docieranie hamulców):
                </label>
                <textarea
                  rows={2}
                  placeholder="np. Następna wymiana oleju przy 199 500 km, kontrola dokręcenia kół po 100 km..."
                  value={order.recommendations || ''}
                  onChange={(e) => void updateOrder(order.id, { recommendations: e.target.value })}
                  className="w-full bg-amber-50/40 border border-amber-300 rounded-xl p-3 text-sm text-slate-900 focus:bg-white focus:border-amber-500"
                />
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const nextDate = new Date();
                      nextDate.setMonth(nextDate.getMonth() + 6);
                      void addReminder({
                        vehicleId: order.vehicleId,
                        orderId: order.id,
                        title: order.recommendations?.trim().slice(0, 120) || `Kontrola / kolejny serwis po ${order.orderNumber}`,
                        dueDate: nextDate.toISOString().split('T')[0],
                        dueMileage: (order.inspection.mileageIn || 0) + 15000,
                        notes: `Utworzono ze zlecenia ${order.orderNumber}`
                      });
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-xs rounded-xl transition-colors text-center"
                  >
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                    <span>+ Ustaw przypomnienie (za 6 mies. / +15 tys. km)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: INSPEKCJA */}
          {activeTab === 'inspekcja' && (
            <div className="space-y-5">
              <OrderPhotos orderId={order.id} />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-white rounded-2xl border border-slate-200 text-xs shadow-sm">
                <div>
                  <label className="font-bold text-slate-700 block mb-2 flex items-center gap-1.5">
                    <Fuel className="w-4 h-4 text-brand-600" /> Poziom paliwa: {order.inspection.fuelLevelPercent}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={order.inspection.fuelLevelPercent}
                    onChange={(e) =>
                      void updateOrder(order.id, {
                        inspection: { ...order.inspection, fuelLevelPercent: parseInt(e.target.value) }
                      })
                    }
                    className="w-full accent-brand-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                    <span>Rezerwa</span>
                    <span>1/4</span>
                    <span>1/2</span>
                    <span>3/4</span>
                    <span>Pełny</span>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-2 flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-sky-600" /> Przebieg przy przyjęciu
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={order.inspection.mileageIn}
                      onChange={(e) =>
                        void updateOrder(order.id, {
                          inspection: { ...order.inspection, mileageIn: parseInt(e.target.value) || 0 }
                        })
                      }
                      className="bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs font-mono text-slate-900 w-full"
                    />
                    <span className="text-slate-500 font-semibold">km</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="font-bold text-slate-700 block">Przekazano przy przyjęciu:</span>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={order.inspection.hasKey}
                      onChange={(e) =>
                        void updateOrder(order.id, {
                          inspection: { ...order.inspection, hasKey: e.target.checked }
                        })
                      }
                      className="accent-brand-600 rounded"
                    />
                    <span>Kluczyk od pojazdu</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={order.inspection.hasRegistrationDoc}
                      onChange={(e) =>
                        void updateOrder(order.id, {
                          inspection: { ...order.inspection, hasRegistrationDoc: e.target.checked }
                        })
                      }
                      className="accent-brand-600 rounded"
                    />
                    <span>Dowód rejestracyjny</span>
                  </label>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                <h4 className="font-bold text-sm text-slate-900 mb-3">
                  Wizualny schemat uszkodzeń zewnętrznych:
                </h4>
                <CarDiagram
                  damages={order.inspection.damages}
                  onChange={(newDamages) =>
                    void updateOrder(order.id, {
                      inspection: { ...order.inspection, damages: newDamages }
                    })
                  }
                />
              </div>
            </div>
          )}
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
