import React, { useState } from 'react';
import { KanbanBoard } from './KanbanBoard';
import { OrdersList } from './OrdersList';
import { LayoutGrid, List } from 'lucide-react';

export const OrdersView: React.FC = () => {
  const [mode, setMode] = useState<'kanban' | 'list'>('kanban');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Zlecenia</h2>
        </div>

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
            <span>Tablica Kanban</span>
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
            <span>Tabela / Lista</span>
          </button>
        </div>
      </div>

      {mode === 'kanban' ? <KanbanBoard /> : <OrdersList />}
    </div>
  );
};
