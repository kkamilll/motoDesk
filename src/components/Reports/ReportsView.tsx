import React, { useRef } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { formatCurrency } from '../../utils/formatters';
import {
  TrendingUp,
  DollarSign,
  Download,
  Upload,
  RotateCcw,
  Wrench,
  Package,
  Calendar,
  CheckCircle2,
  PieChart,
  BarChart3,
  ShieldCheck
} from 'lucide-react';

export const ReportsView: React.FC = () => {
  const {
    orders,
    mechanics,
    inventory,
    resetToDemoData,
    exportDataJSON,
    importDataJSON,
    currentUser,
    settings,
    demoResetEnabled
  } = useWorkshop();
  const isAdmin = currentUser?.role === 'admin';
  const vatMultiplier = 1 + (settings.vatRate ?? 23) / 100;

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Financial calculations
  const totalRevenue = orders.reduce((sum, o) => sum + o.grandTotal, 0);
  const totalLabor = orders.reduce((sum, o) => sum + o.totalLabor, 0);
  const totalParts = orders.reduce((sum, o) => sum + o.totalParts, 0);
  const totalNet = totalRevenue / vatMultiplier;
  const totalVat = totalRevenue - totalNet;
  const avgOrderValue = orders.length > 0 ? totalRevenue / orders.length : 0;

  // Mechanic productivity
  const mechanicStats = mechanics.map(m => {
    const mechOrders = orders.filter(o => o.assignedMechanicId === m.id);
    const mechLaborRevenue = mechOrders.reduce((sum, o) => sum + o.totalLabor, 0);
    const mechHours = mechOrders.reduce((sum, o) => {
      const hours = o.laborItems.reduce((hSum, item) => hSum + item.hours, 0);
      return sum + hours;
    }, 0);

    return {
      mechanic: m,
      ordersCount: mechOrders.length,
      laborRevenue: mechLaborRevenue,
      hours: mechHours
    };
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm(`Zaimportować dane z pliku "${file.name}"? Rekordy o tych samych identyfikatorach zostaną nadpisane.`)) {
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        importDataJSON(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand-500" />
            Finanse
          </h2>
        </div>

        {/* Data Tools: Export / Import / Reset (tylko administrator) */}
        {isAdmin && (
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".json"
            className="hidden"
          />
          <button
            onClick={exportDataJSON}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all whitespace-nowrap"
            title="Eksportuj całą bazę do JSON"
          >
            <Download className="w-3.5 h-3.5 text-sky-600" />
            <span>Eksport</span>
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all whitespace-nowrap"
            title="Przywróć dane z pliku JSON"
          >
            <Upload className="w-3.5 h-3.5 text-brand-600" />
            <span>Import</span>
          </button>
          {demoResetEnabled && (
          <button
            onClick={resetToDemoData}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-all whitespace-nowrap"
            title="Przywróć dane fabryczne"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo</span>
          </button>
          )}
        </div>
        )}
      </div>

      {/* Financial Breakdown Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl min-w-0">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Przychód brutto</span>
          <div className="text-lg sm:text-2xl font-black truncate text-brand-600 font-mono">
            {formatCurrency(totalRevenue)}
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            Netto {formatCurrency(totalNet)}
          </span>
        </div>

        <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl min-w-0">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Robocizna</span>
          <div className="text-lg sm:text-2xl font-black truncate text-emerald-600 font-mono">
            {formatCurrency(totalLabor)}
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            {Math.round((totalLabor / (totalRevenue || 1)) * 100)}% obrotu
          </span>
        </div>

        <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl min-w-0">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Części</span>
          <div className="text-lg sm:text-2xl font-black truncate text-sky-600 font-mono">
            {formatCurrency(totalParts)}
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            {Math.round((totalParts / (totalRevenue || 1)) * 100)}% obrotu
          </span>
        </div>

        <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl min-w-0">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Średnie zlecenie</span>
          <div className="text-lg sm:text-2xl font-black truncate text-slate-900 font-mono">
            {formatCurrency(avgOrderValue)}
          </div>
          <span className="text-[11px] text-slate-500 font-mono mt-1 block">
            {orders.length} zleceń
          </span>
        </div>
      </div>

      {/* Visual Profit Ratio Bar */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl space-y-3">
        <h3 className="font-bold text-sm text-slate-800">Robocizna vs części</h3>
        <div className="w-full h-4 bg-slate-50 rounded-full overflow-hidden flex">
          <div
            style={{ width: `${(totalLabor / (totalRevenue || 1)) * 100}%` }}
            className="bg-emerald-500 h-full"
            title={`Robocizna: ${formatCurrency(totalLabor)}`}
          />
          <div
            style={{ width: `${(totalParts / (totalRevenue || 1)) * 100}%` }}
            className="bg-cyan-500 h-full"
            title={`Części: ${formatCurrency(totalParts)}`}
          />
        </div>

        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-emerald-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Robocizna: {formatCurrency(totalLabor)} ({Math.round((totalLabor / (totalRevenue || 1)) * 100)}%)
          </span>
          <span className="flex items-center gap-1.5 text-sky-600">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
            Części: {formatCurrency(totalParts)} ({Math.round((totalParts / (totalRevenue || 1)) * 100)}%)
          </span>
        </div>
      </div>

      {/* Mechanic Efficiency Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-brand-500" />
          Mechanicy
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Mechanik</th>
                <th className="py-3 px-4 hidden md:table-cell">Specjalizacja</th>
                <th className="py-3 px-4 text-center">Zlecenia</th>
                <th className="py-3 px-4 text-center">Godziny</th>
                <th className="py-3 px-4 text-right">Robocizna</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium">
              {mechanicStats.map(stat => (
                <tr key={stat.mechanic.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-xs"
                        style={{ backgroundColor: stat.mechanic.color }}
                      >
                        {stat.mechanic.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <span className="font-bold text-slate-900">{stat.mechanic.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-500 hidden md:table-cell">{stat.mechanic.specialization}</td>
                  <td className="py-3 px-4 text-center font-mono font-bold text-slate-800">{stat.ordersCount}</td>
                  <td className="py-3 px-4 text-center font-mono font-bold text-brand-600">{stat.hours} rbh</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">
                    {formatCurrency(stat.laborRevenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

