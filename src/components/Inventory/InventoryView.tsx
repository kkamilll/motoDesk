import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import type { InventoryItem } from '../../types/workshop';
import { PageHeader } from '../Common/PageHeader';
import { PART_CATEGORIES, PartModal } from './PartModal';
import { formatCurrency, pluralize } from '../../utils/formatters';
import {
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Edit2,
  TrendingUp,
  DollarSign,
  Boxes
} from 'lucide-react';

export const InventoryView: React.FC = () => {
  const { inventory, adjustStock, canManage } = useWorkshop();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterLowStockOnly, setFilterLowStockOnly] = useState(false);

  const [partModal, setPartModal] = useState<InventoryItem | 'new' | null>(null);

  // Warehouse Financials
  const totalPurchaseValue = inventory.reduce((sum, item) => sum + (item.purchasePrice * item.stockQuantity), 0);
  const totalSellValue = inventory.reduce((sum, item) => sum + (item.sellPrice * item.stockQuantity), 0);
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

  return (
    <div className="space-y-4">
      <PageHeader title="Magazyn" subtitle={pluralize(inventory.length, 'pozycja', 'pozycje', 'pozycji')} />

      {/* KPI Cards: Inventory Value & Low stock alerts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 p-3 sm:p-4 rounded-2xl flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex shrink-0 w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 items-center justify-center text-sky-600">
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
          <div className="hidden sm:flex shrink-0 w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 items-center justify-center text-blue-600">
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
          <div className="hidden sm:flex shrink-0 w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 items-center justify-center text-emerald-600">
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
              {pluralize(lowStockCount, 'część', 'części', 'części')}
            </div>
            <span className="text-[11px] text-amber-700 underline">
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
              {PART_CATEGORIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {canManage && (
          <button
            onClick={() => setPartModal('new')}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-all shadow-sm active:scale-95 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Dodaj część</span>
          </button>
        )}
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
                  {canManage && (
                    <button
                      onClick={() => setPartModal(item)}
                      aria-label={`Edytuj część ${item.name}`}
                      className="p-2 text-slate-400 hover:text-brand-600 rounded-lg bg-slate-50 shrink-0"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  )}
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
                          <div className="text-[11px] text-slate-500 whitespace-nowrap">OEM: {item.oemNumber}</div>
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
                        <span className="px-2 py-0.5 rounded-lg text-[11px] bg-slate-50 border border-slate-200 text-slate-700 font-semibold whitespace-nowrap">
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
                            onClick={() => void adjustStock(item.id, -1)}
                            disabled={item.stockQuantity === 0}
                            aria-label={`Zdejmij 1 sztukę: ${item.name}`}
                            className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm disabled:opacity-50"
                            title="Zdejmij 1 sztukę"
                          >
                            -
                          </button>

                          <div className="min-w-[50px] text-center">
                            <span className={`font-mono font-bold text-sm whitespace-nowrap ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                              {item.stockQuantity} {item.unit}
                            </span>
                            {isLow && (
                              <div className="text-[11px] text-amber-700 font-bold uppercase tracking-wider">
                                Min: {item.minStock}
                              </div>
                            )}
                          </div>

                          <button
                            onClick={() => void adjustStock(item.id, 1)}
                            aria-label={`Przyjmij 1 sztukę: ${item.name}`}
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
                      <td className={`py-3 px-4 text-right font-mono font-semibold ${marginPercent < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {marginPercent > 0 ? '+' : ''}{marginPercent}%
                      </td>

                      {/* Edit */}
                      <td className="py-3 px-4 text-center">
                        {canManage && (
                          <button
                            onClick={() => setPartModal(item)}
                            className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Edytuj część"
                            aria-label={`Edytuj część ${item.name}`}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {partModal && <PartModal item={partModal === 'new' ? undefined : partModal} onClose={() => setPartModal(null)} />}
    </div>
  );
};
