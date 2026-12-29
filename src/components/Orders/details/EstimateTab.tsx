import React, { useState } from 'react';
import { Package, Plus, Trash2, Wrench } from 'lucide-react';
import { useWorkshop } from '../../../context/WorkshopContext';
import type { LaborItem, OrderPartItem, RepairOrder } from '../../../types/workshop';
import { formatCurrency } from '../../../utils/formatters';
import { WorkTimer } from '../WorkTimer';

/** Zakładka „Kosztorys”: czas pracy, robocizna, części i płatność. */
export const EstimateTab: React.FC<{ order: RepairOrder }> = ({ order }) => {
  const { updateOrder, inventory, settings, showToast, canManage } = useWorkshop();
  const { vatRate } = settings;

  // Labor form
  const [newLaborDesc, setNewLaborDesc] = useState('');
  const [newLaborHours, setNewLaborHours] = useState('1.0');
  const [newLaborRate, setNewLaborRate] = useState(() => String(settings.defaultHourlyRate || 180));

  // Part form
  const [newPartName, setNewPartName] = useState('');
  const [newPartQty, setNewPartQty] = useState('1');
  const [newPartPrice, setNewPartPrice] = useState('');
  const [selectedInventoryId, setSelectedInventoryId] = useState('');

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
    const rate = Number.isFinite(parseFloat(newLaborRate)) ? parseFloat(newLaborRate) : settings.defaultHourlyRate;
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
    const qty = Math.max(0.01, parseFloat(newPartQty) || 1);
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
      showToast(`Dodano część i zdjęto ze stanu: ${qty}.`);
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
    if (part.partId && inventory.some(i => i.id === part.partId)) {
      showToast(`Zwrócono na magazyn: ${part.quantity}.`, 'info');
    }
  };

  return (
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
                  <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full font-bold mt-1 border ${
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
                <option key={item.id} value={item.id} disabled={item.stockQuantity <= 0}>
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
                  min="0.01"
                    step="any"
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
              onChange={(e) =>
                  void updateOrder(order.id, { paymentStatus: e.target.value as RepairOrder['paymentStatus'] })
                }
              disabled={!canManage}
              title={canManage ? undefined : 'Płatności rozlicza doradca lub administrator'}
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
              value={order.paymentMethod ?? ''}
              onChange={(e) =>
                  void updateOrder(order.id, { paymentMethod: e.target.value as RepairOrder['paymentMethod'] })
                }
              disabled={!canManage}
              title={canManage ? undefined : 'Płatności rozlicza doradca lub administrator'}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {!order.paymentMethod && <option value="">Nie wybrano</option>}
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
  );
};
