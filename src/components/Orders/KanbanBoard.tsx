import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { OrderStatus } from '../../types/workshop';
import { OrderCard } from './OrderCard';
import { STATUS_CONFIG } from '../../utils/formatters';
import { Plus, Filter, User } from 'lucide-react';

const KANBAN_COLUMNS: OrderStatus[] = [
  'nowe',
  'diagnoza',
  'czesci',
  'w_trakcie',
  'kontrola',
  'gotowe',
  'zakonczone'
];

export const KanbanBoard: React.FC = () => {
  const {
    orders,
    setSelectedOrderId,
    setIsNewOrderOpen,
    setOrderStatus,
    mechanics,
    searchQuery
  } = useWorkshop();

  const [selectedMechanicFilter, setSelectedMechanicFilter] = useState<string>('all');
  const [selectedPriorityFilter, setSelectedPriorityFilter] = useState<string>('all');
  const [draggedOrderId, setDraggedOrderId] = useState<string | null>(null);
  const [mobileStatusTab, setMobileStatusTab] = useState<OrderStatus>('w_trakcie');

  const filteredOrders = orders.filter(order => {
    if (selectedMechanicFilter !== 'all' && order.assignedMechanicId !== selectedMechanicFilter) {
      return false;
    }
    if (selectedPriorityFilter !== 'all' && order.priority !== selectedPriorityFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNumber = order.orderNumber.toLowerCase().includes(q);
      const matchDesc = order.description.toLowerCase().includes(q);
      if (!matchNumber && !matchDesc) {
        return false;
      }
    }
    return true;
  });

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id);
    setDraggedOrderId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetStatus: OrderStatus) => {
    e.preventDefault();
    const orderId = e.dataTransfer.getData('text/plain') || draggedOrderId;
    if (orderId) {
      void setOrderStatus(orderId, targetStatus);
    }
    setDraggedOrderId(null);
  };

  const mobileColumnOrders = filteredOrders.filter(o => o.status === mobileStatusTab);

  return (
    <div className="flex flex-col space-y-4 min-w-0">
      {/* Top Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 p-3.5 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-4 h-4 text-brand-600" />
            <span className="font-bold text-slate-800">Filtry:</span>
          </div>

          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
            <User className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            <select
              value={selectedMechanicFilter}
              onChange={(e) => setSelectedMechanicFilter(e.target.value)}
              className="w-full sm:w-auto bg-slate-50 border border-slate-300 text-xs sm:text-sm rounded-xl px-3 py-2 text-slate-800 font-medium focus:outline-none focus:border-brand-500"
            >
              <option value="all">Wszyscy mechanicy ({orders.length})</option>
              {mechanics.map(m => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <select
            value={selectedPriorityFilter}
            onChange={(e) => setSelectedPriorityFilter(e.target.value)}
            className="w-full sm:w-auto bg-slate-50 border border-slate-300 text-xs sm:text-sm rounded-xl px-3 py-2 text-slate-800 font-medium focus:outline-none focus:border-brand-500"
          >
            <option value="all">Wszystkie priorytety</option>
            <option value="pilny">Tylko Pilne</option>
            <option value="wysoki">Wysoki</option>
            <option value="normalny">Normalny</option>
            <option value="niski">Niski</option>
          </select>
        </div>

        <button
          onClick={() => setIsNewOrderOpen(true)}
          className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-all shadow-sm active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nowe Zlecenie</span>
        </button>
      </div>

      {/* MOBILE / TABLET VIEW (< lg): Status Tabs + Clean Responsive Card Grid */}
      <div className="lg:hidden space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1.5 -mx-1 px-1">
          {KANBAN_COLUMNS.map(st => {
            const meta = STATUS_CONFIG[st];
            const count = filteredOrders.filter(o => o.status === st).length;
            const active = mobileStatusTab === st;
            return (
              <button
                key={st}
                onClick={() => setMobileStatusTab(st)}
                className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                <span>{meta.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {mobileColumnOrders.length === 0 ? (
          <div className="bg-white border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center text-sm text-slate-500">
            Brak zleceń w statusie „{STATUS_CONFIG[mobileStatusTab].label}”.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {mobileColumnOrders.map(order => (
              <OrderCard
                key={order.id}
                order={order}
                onOpenDetails={(id) => setSelectedOrderId(id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* DESKTOP VIEW (>= lg): Contained Horizontal Scroll Kanban with Spacious Columns */}
      <div className="hidden lg:block w-full overflow-x-auto pb-4">
        <div className="flex gap-4 w-max min-h-[calc(100vh-260px)]">
          {KANBAN_COLUMNS.map((colStatus) => {
            const meta = STATUS_CONFIG[colStatus];
            const columnOrders = filteredOrders.filter(o => o.status === colStatus);

            return (
              <div
                key={colStatus}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, colStatus)}
                className={`w-[310px] shrink-0 flex flex-col bg-slate-200/70 border border-slate-300/80 border-t-4 ${meta.accentTop} rounded-2xl overflow-hidden max-h-[calc(100vh-250px)]`}
              >
                {/* Column Header */}
                <div className="p-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dot}`} />
                    <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 truncate">
                      {meta.label}
                    </h3>
                  </div>
                  <span className="text-xs font-mono font-bold bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200 text-slate-700 shrink-0">
                    {columnOrders.length}
                  </span>
                </div>

                {/* Column Body */}
                <div className="flex-1 p-3 overflow-y-auto space-y-3">
                  {columnOrders.length === 0 ? (
                    <div className="h-28 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl text-slate-400 text-xs text-center p-3 bg-white/40">
                      <span className="font-semibold">Brak zleceń</span>
                      <span className="text-[11px] mt-0.5">Przeciągnij kartę tutaj</span>
                    </div>
                  ) : (
                    columnOrders.map((order) => (
                      <div
                        key={order.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, order.id)}
                        className="transition-transform active:opacity-60"
                      >
                        <OrderCard
                          order={order}
                          onOpenDetails={(id) => setSelectedOrderId(id)}
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
