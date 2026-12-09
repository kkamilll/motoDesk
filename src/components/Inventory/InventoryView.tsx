import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { InventoryItem } from '../../types/workshop';
import { formatCurrency } from '../../utils/formatters';
import {
  Package,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Edit2,
  TrendingUp,
  DollarSign,
  Boxes,
  X,
  CheckCircle2,
  ArrowUpDown
} from 'lucide-react';

export const InventoryView: React.FC = () => {
  const { inventory, addInventoryItem, updateInventoryItem, adjustStock } = useWorkshop();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterLowStockOnly, setFilterLowStockOnly] = useState(false);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // Form state
  const [sku, setSku] = useState('');
  const [oem, setOem] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InventoryItem['category']>('Filtry');
  const [manufacturer, setManufacturer] = useState('');
  const [stockQty, setStockQty] = useState('5');
  const [minStock, setMinStock] = useState('2');
  const [purchasePrice, setPurchasePrice] = useState('50');
  const [sellPrice, setSellPrice] = useState('85');
  const [unit, setUnit] = useState('szt.');
  const [location, setLocation] = useState('Regał A-01');

  // Warehouse Financials
  const totalPurchaseValue = inventory.reduce((sum, item) => sum + (item.purchasePrice * item.stockQuantity), 0);
  const totalSellValue = inventory.reduce((sum, item) => sum + (item.sellPrice * item.stockQuantity), 0);
  const potentialProfit = totalSellValue - totalPurchaseValue;
  const lowStockCount = inventory.filter(i => i.stockQuantity <= i.minStock).length;

  // Filter items
  const filteredItems = inventory.filter(item => {
    if (filterLowStockOnly && item.stockQuantity > item.minStock) return false;
    if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchSku = item.sku.toLowerCase().includes(q);
      const matchOem = item.oemNumber?.toLowerCase().includes(q) || false;
      const matchMan = item.manufacturer.toLowerCase().includes(q);
      return matchName || matchSku || matchOem || matchMan;
    }

    return true;
  });

  const openNewItem = () => {
    setEditingItem(null);
    setSku(`PART-${Date.now().toString().slice(-6)}`);
    setOem('');
    setName('');
    setCategory('Filtry');
    setManufacturer('');
    setStockQty('5');
    setMinStock('2');
    setPurchasePrice('50');
    setSellPrice('80');
    setUnit('szt.');
    setLocation('Regał A-01');
    setIsModalOpen(true);
  };

  const openEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setSku(item.sku);
    setOem(item.oemNumber || '');
    setName(item.name);
    setCategory(item.category);
    setManufacturer(item.manufacturer);
    setStockQty(item.stockQuantity.toString());
    setMinStock(item.minStock.toString());
    setPurchasePrice(item.purchasePrice.toString());
    setSellPrice(item.sellPrice.toString());
    setUnit(item.unit);
    setLocation(item.location);
    setIsModalOpen(true);
  };

  const saveItem = () => {
    if (!name.trim() || !sku.trim()) {
      alert('Uzupełnij nazwę części i kod SKU.');
      return;
    }

    const payload = {
      sku: sku.trim().toUpperCase(),
      oemNumber: oem.trim().toUpperCase() || undefined,
      name: name.trim(),
      category,
      manufacturer: manufacturer.trim() || 'Nieznany',
      stockQuantity: parseInt(stockQty) || 0,
      minStock: parseInt(minStock) || 1,
      purchasePrice: parseFloat(purchasePrice) || 0,
      sellPrice: parseFloat(sellPrice) || 0,
      unit,
      location: location.trim() || 'Magazyn główny'
    };

    if (editingItem) {
      updateInventoryItem(editingItem.id, payload);
    } else {
      addInventoryItem(payload);
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards: Inventory Value & Low stock alerts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 p-3 sm:p-4 rounded-2xl flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex shrink-0 w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-sky-600">
            <Boxes className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="text-xs text-slate-500">Na stanie</span>
            <div className="text-base sm:text-xl font-black truncate text-slate-900 font-mono">
              {inventory.reduce((sum, i) => sum + i.stockQuantity, 0)} <span className="text-xs font-normal text-slate-500">szt. / {inventory.length} poz.</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-3 sm:p-4 rounded-2xl flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex shrink-0 w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600">
            <DollarSign className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="text-xs text-slate-500">Wartość zakupu</span>
            <div className="text-base sm:text-xl font-black truncate text-slate-900 font-mono">
              {formatCurrency(totalPurchaseValue)}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-3 sm:p-4 rounded-2xl flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex shrink-0 w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="text-xs text-slate-500">Wartość sprzedaży</span>
            <div className="text-base sm:text-xl font-black truncate text-emerald-600 font-mono">
              {formatCurrency(totalSellValue)}
            </div>
          </div>
        </div>

        <div
          onClick={() => setFilterLowStockOnly(!filterLowStockOnly)}
          className={`border p-3 sm:p-4 rounded-2xl flex items-center gap-3 min-w-0 cursor-pointer transition-all ${
            lowStockCount > 0
              ? 'bg-amber-50 border-amber-300 hover:bg-amber-100/70'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className={`hidden sm:flex shrink-0 w-11 h-11 rounded-2xl items-center justify-center ${
            lowStockCount > 0 ? 'bg-amber-500/20 text-amber-700' : 'bg-slate-100 text-slate-500'
          }`}>
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="text-xs text-slate-500">Niski stan</span>
            <div className={`text-base sm:text-xl font-black font-mono truncate ${lowStockCount > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
              {lowStockCount} {lowStockCount === 1 ? 'część' : 'części'}
            </div>
            <span className="text-[10px] text-amber-500 underline">
              {filterLowStockOnly ? 'Pokaż wszystkie' : 'Filtruj braki'}
            </span>
          </div>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 p-3.5 rounded-2xl shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Szukaj po nazwie, SKU, OEM..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 pl-10 pr-3 py-2 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-500"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full sm:w-auto bg-slate-50 border border-slate-300 text-sm rounded-xl px-3 py-2 text-slate-800 font-medium focus:outline-none focus:border-brand-500"
            >
              <option value="all">Wszystkie kategorie</option>
              <option value="Filtry">Filtry</option>
              <option value="Oleje i płyny">Oleje i płyny</option>
              <option value="Układ hamulcowy">Układ hamulcowy</option>
              <option value="Zawieszenie">Zawieszenie</option>
              <option value="Silnik">Silnik</option>
              <option value="Elektryka">Elektryka</option>
              <option value="Inne">Inne</option>
            </select>
          </div>
        </div>

        <button
          onClick={openNewItem}
          className="w-full sm:w-auto flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-all shadow-sm active:scale-95 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Dodaj Część</span>
        </button>
      </div>

      {/* MOBILE VIEW (< md): Touch-friendly Inventory Cards */}
      <div className="md:hidden space-y-3">
        {filteredItems.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-400">
            Brak części spełniających kryteria.
          </div>
        ) : (
          filteredItems.map(item => {
            const isLow = item.stockQuantity <= item.minStock;
            return (
              <div key={item.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 break-words">{item.name}</div>
                    <div className="text-xs text-slate-500 font-mono mt-0.5">
                      {item.sku} • {item.location}
                    </div>
                  </div>
                  <button
                    onClick={() => openEditItem(item)}
                    className="p-2 text-slate-400 hover:text-brand-600 rounded-lg bg-slate-50 shrink-0"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div>
                    <div className="text-xs text-slate-500">Cena sprzedaży</div>
                    <div className="font-mono font-extrabold text-sm text-slate-900">{formatCurrency(item.sellPrice)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => void adjustStock(item.id, -1)}
                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                    >
                      -
                    </button>
                    <span className={`font-mono font-extrabold text-sm min-w-[54px] text-center ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                      {item.stockQuantity} {item.unit}
                    </span>
                    <button
                      onClick={() => void adjustStock(item.id, 1)}
                      className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* DESKTOP VIEW (>= md): Parts Table */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Kod / OEM</th>
                <th className="py-3 px-4">Nazwa części</th>
                <th className="py-3 px-4">Kategoria</th>
                <th className="py-3 px-4">Lokalizacja</th>
                <th className="py-3 px-4 text-center">Stan na magazynie</th>
                <th className="py-3 px-4 text-right">Cena Zakupu</th>
                <th className="py-3 px-4 text-right">Cena Sprzedaży</th>
                <th className="py-3 px-4 text-right">Marża</th>
                <th className="py-3 px-4 text-center">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Brak części spełniających kryteria.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isLow = item.stockQuantity <= item.minStock;
                  const marginPercent = item.purchasePrice > 0
                    ? Math.round(((item.sellPrice - item.purchasePrice) / item.purchasePrice) * 100)
                    : 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      {/* SKU / OEM */}
                      <td className="py-3 px-4 font-mono">
                        <div className="font-bold text-slate-900 whitespace-nowrap">{item.sku}</div>
                        {item.oemNumber && (
                          <div className="text-[10px] text-slate-500 whitespace-nowrap">OEM: {item.oemNumber}</div>
                        )}
                      </td>

                      {/* Name & Manufacturer */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">{item.name}</div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Producent: <span className="text-slate-700 font-semibold">{item.manufacturer}</span>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] bg-slate-50 border border-slate-200 text-slate-700 font-semibold whitespace-nowrap">
                          {item.category}
                        </span>
                      </td>

                      {/* Location */}
                      <td className="py-3 px-4 text-slate-500">
                        <span className="font-mono text-[11px]">{item.location}</span>
                      </td>

                      {/* Stock Quantity & Quick adjustments */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => adjustStock(item.id, -1)}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm"
                            title="Zdejmij 1 sztukę"
                          >
                            -
                          </button>

                          <div className="min-w-[50px] text-center">
                            <span className={`font-mono font-bold text-sm whitespace-nowrap ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                              {item.stockQuantity} {item.unit}
                            </span>
                            {isLow && (
                              <div className="text-[9px] text-amber-500 font-bold uppercase tracking-wider">
                                Min: {item.minStock}
                              </div>
                            )}
                          </div>

                          <button
                            onClick={() => adjustStock(item.id, 1)}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm"
                            title="Przyjmij 1 sztukę"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Purchase Price */}
                      <td className="py-3 px-4 text-right font-mono text-slate-500">
                        {formatCurrency(item.purchasePrice)}
                      </td>

                      {/* Sell Price */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(item.sellPrice)}
                      </td>

                      {/* Margin */}
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600">
                        +{marginPercent}%
                      </td>

                      {/* Edit */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => openEditItem(item)}
                          className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Edytuj kartotekę części"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* INVENTORY MODAL */}
      {isModalOpen && (
        <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/55 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingItem ? 'Edycja Części Magazynowej' : 'Dodaj Część do Magazynu'}
              </h3>
              <button onClick={() => setIsModalOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Kod SKU / Warsztatowy *</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Numer OEM (katalogowy)</label>
                  <input
                    type="text"
                    placeholder="np. 03N 115 562"
                    value={oem}
                    onChange={(e) => setOem(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Nazwa części *</label>
                <input
                  type="text"
                  placeholder="np. Klocki hamulcowe ATE Ceramic przód"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Kategoria</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  >
                    <option value="Filtry">Filtry</option>
                    <option value="Oleje i płyny">Oleje i płyny</option>
                    <option value="Układ hamulcowy">Układ hamulcowy</option>
                    <option value="Zawieszenie">Zawieszenie</option>
                    <option value="Silnik">Silnik</option>
                    <option value="Elektryka">Elektryka</option>
                    <option value="Inne">Inne</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Producent / Marka</label>
                  <input
                    type="text"
                    placeholder="np. Bosch, Motul, Lemförder"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Ilość na stanie</label>
                  <input
                    type="number"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono text-center"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Stan minimalny</label>
                  <input
                    type="number"
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono text-center"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Jednostka</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Cena zakupu netto (zł)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Cena sprzedaży brutto (zł)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Lokalizacja na magazynie (regał/półka)</label>
                <input
                  type="text"
                  placeholder="np. Regał B-03, Półka 2"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={saveItem}
                className="px-5 py-2 bg-brand-500 hover:bg-brand-400 text-white text-xs font-bold rounded-xl"
              >
                Zapisz Część
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

