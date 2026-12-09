import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { LicensePlate } from '../Common/LicensePlate';
import { OrderCard } from './OrderCard';
import { formatCurrency, formatDate, STATUS_CONFIG, PRIORITY_CONFIG } from '../../utils/formatters';
import {
  Printer,
  ChevronRight,
  Wrench,
  Search,
  Filter,
  Plus
} from 'lucide-react';

export const OrdersList: React.FC = () => {
  const {
    orders,
    getCustomer,
    getVehicle,
    getMechanic,
    getBay,
    setSelectedOrderId,
    setPrintingOrderId,
    setIsNewOrderOpen,
    searchQuery,
    setSearchQuery
  } = useWorkshop();

  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredOrders = orders.filter(order => {
    if (statusFilter !== 'all' && order.status !== statusFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const customer = getCustomer(order.customerId);
      const vehicle = getVehicle(order.vehicleId);

      const matchNum = order.orderNumber.toLowerCase().includes(q);
      const matchCust = customer?.name.toLowerCase().includes(q) || customer?.phone.includes(q);
      const matchPlate = vehicle?.plateNumber.toLowerCase().includes(q);
      const matchMake = vehicle ? `${vehicle.make} ${vehicle.model}`.toLowerCase().includes(q) : false;
      const matchVin = vehicle?.vin.toLowerCase().includes(q);

      if (!matchNum && !matchCust && !matchPlate && !matchMake && !matchVin) return false;
    }

    return true;
  });

  return (
    <div className="space-y-4 min-w-0">
      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 p-3.5 rounded-2xl shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Szukaj po nr zlecenia, tablicy, VIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 pl-10 pr-3 py-2 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-500"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto bg-slate-50 border border-slate-300 text-sm rounded-xl px-3 py-2 text-slate-800 font-medium focus:outline-none focus:border-brand-500"
            >
              <option value="all">Wszystkie statusy ({orders.length})</option>
              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                <option key={key} value={key}>
                  {config.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={() => setIsNewOrderOpen(true)}
          className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-sm active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nowe Zlecenie</span>
        </button>
      </div>

      {/* MOBILE VIEW (< md): Responsive Cards */}
      <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-400">
            Brak zleceń spełniających kryteria wyszukiwania.
          </div>
        ) : (
          filteredOrders.map(order => (
            <OrderCard
              key={order.id}
              order={order}
              onOpenDetails={(id) => setSelectedOrderId(id)}
            />
          ))
        )}
      </div>

      {/* DESKTOP VIEW (>= md): Crisp Full Table */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">Nr Zlecenia</th>
                <th className="py-3.5 px-4">Pojazd / Rejestracja</th>
                <th className="py-3.5 px-4">Klient</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Priorytet</th>
                <th className="py-3.5 px-4">Stanowisko / Mechanik</th>
                <th className="py-3.5 px-4">Przyjęto</th>
                <th className="py-3.5 px-4 text-right">Kwota Brutto</th>
                <th className="py-3.5 px-4 text-center">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Brak zleceń spełniających kryteria wyszukiwania.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const customer = getCustomer(order.customerId);
                  const vehicle = getVehicle(order.vehicleId);
                  const mechanic = getMechanic(order.assignedMechanicId);
                  const bay = getBay(order.repairBayId);
                  const statusMeta = STATUS_CONFIG[order.status];
                  const priorityMeta = PRIORITY_CONFIG[order.priority];

                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className="hover:bg-orange-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs font-bold text-slate-900 group-hover:text-brand-600">
                          {order.orderNumber}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">
                              {vehicle ? `${vehicle.make} ${vehicle.model}` : '—'}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              VIN: {vehicle?.vin?.slice(0, 11)}...
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{customer?.name || '—'}</div>
                        <div className="text-xs text-slate-500">{customer?.phone}</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border font-bold ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] border ${priorityMeta.badge}`}>
                          {priorityMeta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          {mechanic ? (
                            <div className="flex items-center gap-1 text-xs text-slate-800 font-semibold">
                              <Wrench className="w-3 h-3 text-brand-600" />
                              <span>{mechanic.name}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-xs">Nieprzypisany</span>
                          )}
                          {bay && (
                            <div className="text-[11px] text-sky-700 font-medium">
                              {bay.name}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 font-mono text-xs whitespace-nowrap">
                        {formatDate(order.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-sm text-slate-900 whitespace-nowrap">
                        {formatCurrency(order.grandTotal)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setPrintingOrderId(order.id)}
                            className="p-2 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Drukuj kartę naprawy"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="p-2 text-slate-400 hover:text-brand-600 hover:bg-orange-50 rounded-lg transition-colors"
                            title="Otwórz szczegóły"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
