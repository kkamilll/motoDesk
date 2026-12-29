import React from 'react';
import { Bell } from 'lucide-react';
import { useWorkshop } from '../../../context/WorkshopContext';
import type { RepairOrder } from '../../../types/workshop';
import { AutoSaveTextarea } from '../../Common/AutoSave';

/** Zakładka „Usterki i diagnoza”: opisy widoczne dla klienta oraz przypomnienie o kolejnym serwisie. */
export const DiagnosisTab: React.FC<{ order: RepairOrder }> = ({ order }) => {
  const { updateOrder, addReminder } = useWorkshop();

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
      <div>
        <label className="text-xs font-bold text-slate-700 block mb-1.5">
          Powód wizyty / Opis zlecenia:
        </label>
        <AutoSaveTextarea
          rows={3}
          value={order.description ?? ''}
              onSave={description => updateOrder(order.id, { description })}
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
        <AutoSaveTextarea
          rows={3}
          placeholder="Wpisz wynik weryfikacji, kody błędów OBD2, wykryte luzy/zużycie..."
          value={order.diagnosis ?? ''}
              onSave={diagnosis => updateOrder(order.id, { diagnosis })}
          className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
        />
      </div>

      <div>
        <label className="text-xs font-bold text-emerald-700 block mb-1.5">
          Szczegółowy opis wykonanych prac (pokazywany klientowi przy odbiorze i na wydruku):
        </label>
        <AutoSaveTextarea
          rows={4}
          placeholder="Opisz dokładnie krok po kroku co zostało wymienione, oczyszczone, wyregulowane i sprawdzone..."
          value={order.workPerformed ?? ''}
              onSave={workPerformed => updateOrder(order.id, { workPerformed })}
          className="w-full bg-emerald-50/40 border border-emerald-300 rounded-xl p-3 text-sm text-slate-900 focus:bg-white focus:border-emerald-500"
        />
      </div>

      <div>
        <label className="text-xs font-bold text-amber-800 block mb-1.5">
          Zalecenia dla kierowcy po naprawie (np. kolejny przegląd, docieranie hamulców):
        </label>
        <AutoSaveTextarea
          rows={2}
          placeholder="np. Następna wymiana oleju przy 199 500 km, kontrola dokręcenia kół po 100 km..."
          value={order.recommendations ?? ''}
              onSave={recommendations => updateOrder(order.id, { recommendations })}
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
  );
};
