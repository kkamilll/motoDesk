import React, { useState } from 'react';
import { KanbanBoard } from './KanbanBoard';
import { OrdersList } from './OrdersList';
import { useWorkshop } from '../../context/WorkshopContext';
import { PageHeader } from '../Common/PageHeader';
import { pluralize } from '../../utils/formatters';
import { LayoutGrid, List } from 'lucide-react';

export const OrdersView: React.FC = () => {
  const [mode, setMode] = useState<'kanban' | 'list'>('kanban');
  const { orders } = useWorkshop();
  const active = orders.filter(o => o.status !== 'zakonczone').length;

  return (
    <div className="space-y-4">
      <PageHeader title="Zlecenia" subtitle={pluralize(active, 'aktywne zlecenie', 'aktywne zlecenia', 'aktywnych zleceń')}>
        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex items-center bg-white border border-slate-200 p-1 rounded-xl text-xs sm:text-sm font-semibold shadow-sm gap-1">
          <button
            onClick={() => setMode('kanban')}
            className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg transition-all whitespace-nowrap ${
              mode === 'kanban'
                ? 'bg-slate-900 text-white font-bold shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Tablica</span>
          </button>
          <button
            onClick={() => setMode('list')}
            className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg transition-all whitespace-nowrap ${
              mode === 'list'
                ? 'bg-slate-900 text-white font-bold shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-4 h-4" />
            <span>Lista</span>
          </button>
        </div>
      </PageHeader>

      {mode === 'kanban' ? <KanbanBoard /> : <OrdersList />}
    </div>
  );
};
