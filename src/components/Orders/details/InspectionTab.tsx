import React from 'react';
import { Car, Fuel } from 'lucide-react';
import { useWorkshop } from '../../../context/WorkshopContext';
import type { RepairOrder } from '../../../types/workshop';
import { AutoSaveInput } from '../../Common/AutoSave';
import { CarDiagram } from '../../Inspection/CarDiagram';
import { OrderPhotos } from '../OrderPhotos';

/** Zakładka „Przyjęcie i protokół”: zdjęcia, paliwo, przebieg i uszkodzenia nadwozia. */
export const InspectionTab: React.FC<{ order: RepairOrder }> = ({ order }) => {
  const { updateOrder } = useWorkshop();

  return (
    <div className="space-y-5">
      <OrderPhotos orderId={order.id} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-white rounded-2xl border border-slate-200 text-xs shadow-sm">
        <div>
          <label className="font-bold text-slate-700 block mb-2 flex items-center gap-1.5">
            <Fuel className="w-4 h-4 text-brand-600" /> Poziom paliwa: {order.inspection.fuelLevelPercent}%
          </label>
          <AutoSaveInput
            type="range"
            min="0"
            max="100"
            step="5"
            value={String(order.inspection.fuelLevelPercent)}
              onSave={value => updateOrder(order.id, { inspection: { fuelLevelPercent: Number(value) } })}
            className="w-full accent-brand-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-slate-500 mt-1">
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
            <AutoSaveInput
              type="number"
              value={String(order.inspection.mileageIn)}
              min="0"
              onSave={value => updateOrder(order.id, { inspection: { mileageIn: parseInt(value, 10) || 0 } })}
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
                  inspection: { hasKey: e.target.checked }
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
                  inspection: { hasRegistrationDoc: e.target.checked }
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
              inspection: { damages: newDamages }
            })
          }
        />
      </div>
    </div>
  );
};
