import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useWorkshop } from '../../context/WorkshopContext';
import { useEscapeKey } from '../../hooks';
import type { Vehicle, VehicleHistoryEntry } from '../../types/workshop';
import { formatCurrency } from '../../utils/formatters';
import { LicensePlate } from '../Common/LicensePlate';

/** Książka serwisowa pojazdu: wpisy z zakończonych zleceń oraz ręczne wpisy archiwalne. */
export const ServiceBookModal: React.FC<{ vehicle: Vehicle; onClose: () => void }> = ({ vehicle, onClose }) => {
  const { orders, vehicleHistory, addVehicleHistoryEntry, deleteVehicleHistoryEntry, setSelectedOrderId, isAdmin } =
    useWorkshop();
  useEscapeKey(onClose);

  const [isAddingHistory, setIsAddingHistory] = useState(false);
  const [histDate, setHistDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [histMileage, setHistMileage] = useState(String(vehicle.mileage));
  const [histTitle, setHistTitle] = useState('');
  const [histWork, setHistWork] = useState('');
  const [histParts, setHistParts] = useState('');
  const [histRecs, setHistRecs] = useState('');
  const [histCost, setHistCost] = useState('');

  const entries = vehicleHistory.filter(h => h.vehicleId === vehicle.id);
  const openOrders = orders.filter(
    o => o.vehicleId === vehicle.id && o.status !== 'gotowe' && o.status !== 'zakonczone'
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addVehicleHistoryEntry(vehicle.id, {
        date: histDate,
        mileage: parseInt(histMileage, 10) || vehicle.mileage,
        title: histTitle.trim(),
        workPerformed: histWork.trim(),
        partsUsed: histParts.trim(),
        recommendations: histRecs.trim() || undefined,
        totalCost: parseFloat(histCost) || 0
      });
    } catch {
      return; // formularz zostaje z wpisanymi danymi
    }
    setHistTitle('');
    setHistWork('');
    setHistParts('');
    setHistRecs('');
    setHistCost('');
    setIsAddingHistory(false);
  };

  const handleDelete = (entry: VehicleHistoryEntry) => {
    if (window.confirm(`Usunąć wpis „${entry.title}” z ${entry.date}? Operacji nie można cofnąć.`)) {
      void deleteVehicleHistoryEntry(vehicle.id, entry.id);
    }
  };

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white border-0 sm:border border-slate-200 rounded-none sm:rounded-3xl w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <LicensePlate plateNumber={vehicle.plateNumber} size="md" />
            <div className="min-w-0">
              <h3 className="font-black text-base text-white truncate">
                Książka Serwisowa: {vehicle.make} {vehicle.model} ({vehicle.year})
              </h3>
              <p className="text-xs text-slate-300 font-mono truncate">
                VIN: {vehicle.vin || '-'} • Przebieg: {vehicle.mileage.toLocaleString('pl-PL')} km
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsAddingHistory(!isAddingHistory)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-xl transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAddingHistory ? 'Ukryj formularz' : 'Dodaj wpis archiwalny'}</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Zamknij"
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 p-5 overflow-y-auto space-y-5 bg-slate-50">
          {/* Manual Archival Entry Form */}
          {isAddingHistory && (
            <form
              onSubmit={handleSave}
              className="bg-white border-2 border-brand-200 rounded-2xl p-4 space-y-3 shadow-sm text-xs"
            >
              <div className="font-extrabold text-sm text-slate-900">
                Nowy wpis w stałej historii pojazdu
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Data serwisu *</label>
                  <input
                    type="date"
                    required
                    value={histDate}
                    onChange={(e) => setHistDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Przebieg (km) *</label>
                  <input
                    type="number"
                    required
                    value={histMileage}
                    onChange={(e) => setHistMileage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Koszt brutto (zł)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={histCost}
                    onChange={(e) => setHistCost(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Tytuł / rodzaj prac *</label>
                <input
                  type="text"
                  required
                  placeholder="np. Wymiana rozrządu z pompą wody, przegląd okresowy"
                  value={histTitle}
                  onChange={(e) => setHistTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-600 block mb-1">Szczegółowy opis co zostało zrobione *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Co dokładnie wymieniono, sprawdzono i wyregulowano..."
                  value={histWork}
                  onChange={(e) => setHistWork(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Użyte części (oddzielone przecinkiem)</label>
                  <input
                    type="text"
                    placeholder="np. Olej Motul 5W30, Filtr MANN, Klocki ATE"
                    value={histParts}
                    onChange={(e) => setHistParts(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Zalecenia na przyszłość</label>
                  <input
                    type="text"
                    placeholder="np. Następny olej przy 215 000 km"
                    value={histRecs}
                    onChange={(e) => setHistRecs(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddingHistory(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl"
                >
                  Zapisz wpis w historii
                </button>
              </div>
            </form>
          )}

          {/* Active / In-progress orders note */}
          {openOrders.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
                Bieżące zlecenia w toku:
              </div>
              {openOrders.map(o => (
                  <div
                    key={o.id}
                    onClick={() => {
                      onClose();
                      setSelectedOrderId(o.id);
                    }}
                    className="p-3.5 bg-orange-50 border border-orange-200 hover:border-brand-400 rounded-2xl cursor-pointer flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-brand-700 mr-2">{o.orderNumber}</span>
                      <span className="font-bold text-slate-900">{o.description}</span>
                    </div>
                    <span className="font-mono font-bold text-slate-900 shrink-0">{formatCurrency(o.grandTotal)}</span>
                  </div>
                ))}
            </div>
          )}

          {/* Permanent Service Book Timeline */}
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Zapisana historia serwisowa ({entries.length}) - archiwizowana automatycznie po naprawie
            </div>

            {entries.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-xs text-slate-500">
                Brak zapisanych wpisów archiwalnych. Zlecenia ze statusem „Gotowe” lub „Zakończone” zapisują się tu automatycznie.
              </div>
            ) : (
              entries.map(entry => (
                <div
                  key={entry.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-extrabold text-xs bg-slate-900 text-white px-2.5 py-1 rounded-lg">
                        {entry.date}
                      </span>
                      <span className="font-mono font-bold text-xs bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-1 rounded-lg">
                        {entry.mileage.toLocaleString('pl-PL')} km
                      </span>
                      {entry.orderNumber && (
                        <span className="font-mono text-xs font-bold text-brand-600">
                          {entry.orderNumber}
                        </span>
                      )}
                      <span className="text-[11px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {entry.source === 'zlecenie' ? 'Ze zlecenia' : 'Wpis ręczny'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-sm text-slate-900">
                        {formatCurrency(entry.totalCost)}
                      </span>
                      {isAdmin && (
                        <button
                          onClick={() => handleDelete(entry)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          title="Usuń wpis z historii"
                          aria-label="Usuń wpis z historii"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h4 className="font-extrabold text-sm text-slate-900">{entry.title}</h4>

                  <p className="text-xs text-slate-700 leading-relaxed bg-emerald-50/50 border border-emerald-100 rounded-xl p-3">
                    <strong className="text-emerald-800">Wykonane prace: </strong>
                    {entry.workPerformed}
                  </p>

                  {entry.partsUsed.length > 0 && (
                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                      <strong className="text-slate-800">Wymienione części: </strong>
                      {entry.partsUsed.join(', ')}
                    </div>
                  )}

                  {entry.recommendations && (
                    <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      <strong>Zalecenia: </strong>
                      {entry.recommendations}
                    </div>
                  )}

                  {entry.mechanicName && (
                    <div className="text-[11px] text-slate-400">
                      Wykonawca: <strong className="text-slate-600">{entry.mechanicName}</strong>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Historia jest zapisywana trwale w bazie danych - pozostaje nawet po usunięciu starego zlecenia z tablicy.
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-xs font-bold rounded-xl text-white"
          >
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
};
