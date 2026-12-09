import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { LicensePlate } from '../Common/LicensePlate';
import { formatCurrency, STATUS_CONFIG } from '../../utils/formatters';
import {
  Wrench,
  Car,
  CheckCircle,
  AlertOctagon,
  Settings,
  Phone,
  User,
  Clock,
  ArrowRight,
  Plus,
  Trash2
} from 'lucide-react';
import type { RepairBay } from '../../types/workshop';

const BAY_TYPE_LABELS: Record<RepairBay['type'], string> = {
  podnosnik_kolumnowy: 'Podnośnik kolumnowy',
  podnosnik_nozycowy: 'Podnośnik nożycowy',
  diagnostyka: 'Diagnostyka',
  geometria: 'Geometria',
  elektryka: 'Elektryka / EV'
};

export const BaysView: React.FC = () => {
  const { bays, updateBay, addBay, deleteBay, orders, getVehicle, getCustomer, getMechanic, mechanics, setSelectedOrderId, currentUser } =
    useWorkshop();
  const isAdmin = currentUser?.role === 'admin';
  const [newBayName, setNewBayName] = useState('');
  const [newBayType, setNewBayType] = useState<RepairBay['type']>('podnosnik_kolumnowy');

  const handleAddBay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBayName.trim()) return;
    await addBay({ name: newBayName.trim(), type: newBayType });
    setNewBayName('');
  };

  return (
    <div className="space-y-6">
      {/* Bays Header with Workshop Photography */}
      <div className="relative overflow-hidden bg-slate-900 text-white border border-slate-800 p-5 sm:p-6 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
        <img
          src="/images/hero-workshop.jpg"
          alt="Hala warsztatowa"
          className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-900/60 pointer-events-none" />
        <div className="relative z-10">
          <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
            <Wrench className="w-5 h-5 text-brand-400" />
            Stanowiska
          </h2>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-emerald-300 bg-emerald-950/80 border border-emerald-700/80 px-3 py-1.5 rounded-xl font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Wolne: {bays.filter(b => b.status === 'wolne').length}
          </span>
          <span className="flex items-center gap-1.5 text-orange-300 bg-orange-950/80 border border-orange-700/80 px-3 py-1.5 rounded-xl font-bold">
            <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
            Zajęte: {bays.filter(b => b.status === 'zajete').length}
          </span>
          <span className="flex items-center gap-1.5 text-slate-300 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-xl font-bold">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            Konserwacja: {bays.filter(b => b.status === 'konserwacja').length}
          </span>
        </div>
      </div>

      {/* Grid of Workshop Bays */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {bays.map((bay, idx) => {
          const activeOrder = orders.find(o => o.id === bay.currentOrderId || (o.repairBayId === bay.id && o.status !== 'zakonczone'));
          const vehicle = activeOrder ? getVehicle(activeOrder.vehicleId) : undefined;
          const customer = activeOrder ? getCustomer(activeOrder.customerId) : undefined;
          const mechanic = activeOrder ? getMechanic(activeOrder.assignedMechanicId) : undefined;

          const isOccupied = bay.status === 'zajete' || !!activeOrder;
          const isMaintenance = bay.status === 'konserwacja';

          return (
            <div
              key={bay.id}
              className={`border rounded-3xl p-5 shadow-sm transition-all relative overflow-hidden flex flex-col justify-between ${
                isMaintenance
                  ? 'bg-slate-100 border-slate-200 opacity-70'
                  : isOccupied
                  ? 'bg-white border-brand-500/40 shadow-brand-500/5'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* Header: Bay Name & Status Badge */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">#{idx + 1}</span>
                    <h3 className="font-bold text-sm text-slate-900">{bay.name}</h3>
                  </div>

                  <span
                    className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border ${
                      isMaintenance
                        ? 'bg-slate-100 text-slate-500 border-slate-300'
                        : isOccupied
                        ? 'bg-orange-50 text-brand-700 border-orange-200 animate-pulse'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {isMaintenance ? 'Konserwacja' : isOccupied ? 'Zajęte' : 'Wolne'}
                  </span>
                </div>

                {/* Bay Body Content */}
                {isOccupied && activeOrder ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-brand-600">
                        {activeOrder.orderNumber}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded border ${STATUS_CONFIG[activeOrder.status].bg} ${STATUS_CONFIG[activeOrder.status].text} ${STATUS_CONFIG[activeOrder.status].border}`}>
                        {STATUS_CONFIG[activeOrder.status].label}
                      </span>
                    </div>

                    <div>
                      <div className="font-extrabold text-sm text-slate-900">
                        {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Pojazd na podnośniku'}
                      </div>
                      <div className="mt-1">
                        {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-2">
                      {activeOrder.description}
                    </p>

                    {/* Mechanic & Time */}
                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                      {mechanic ? (
                        <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                          <Wrench className="w-3.5 h-3.5 text-brand-500" />
                          {mechanic.name}
                        </span>
                      ) : (
                        <span className="text-slate-500 italic">Brak przypisanego mechanika</span>
                      )}

                      <span className="font-mono font-bold text-slate-800">
                        {formatCurrency(activeOrder.grandTotal)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-500 text-xs">
                    <Car className="w-8 h-8 text-slate-700 mb-2 stroke-1" />
                    <span>Wolne</span>
                  </div>
                )}
              </div>

              {/* Bottom Actions for Bay */}
              <div className="pt-4 mt-4 border-t border-slate-200 flex items-center justify-between gap-2">
                {isOccupied && activeOrder ? (
                  <button
                    onClick={() => setSelectedOrderId(activeOrder.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded-xl text-xs transition-colors"
                  >
                    <span>Otwórz zlecenie</span>
                    <ArrowRight className="w-3.5 h-3.5 text-brand-600" />
                  </button>
                ) : (
                  <div className="flex gap-2 w-full">
                    <button
                      onClick={() => updateBay(bay.id, { status: bay.status === 'konserwacja' ? 'wolne' : 'konserwacja' })}
                      className="flex-1 py-1.5 bg-slate-100 hover:bg-slate-100 text-slate-500 hover:text-slate-800 text-xs font-medium rounded-xl transition-colors"
                    >
                      {bay.status === 'konserwacja' ? 'Zakończ konserwację' : 'Konserwacja'}
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => {
                          if (window.confirm(`Usunąć stanowisko „${bay.name}”?`)) void deleteBay(bay.id);
                        }}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-xl transition-colors"
                        title="Usuń stanowisko"
                        aria-label={`Usuń stanowisko ${bay.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {isAdmin && (
        <form
          onSubmit={handleAddBay}
          className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-2"
        >
          <input
            value={newBayName}
            onChange={e => setNewBayName(e.target.value)}
            placeholder="Nazwa nowego stanowiska"
            maxLength={100}
            className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-brand-500"
          />
          <select
            value={newBayType}
            onChange={e => setNewBayType(e.target.value as RepairBay['type'])}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm"
          >
            {Object.entries(BAY_TYPE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <button
            type="submit"
            className="flex items-center justify-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2 rounded-xl text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" /> Dodaj stanowisko
          </button>
        </form>
      )}

      {/* Team of Mechanics Section */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
        <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
          <User className="w-5 h-5 text-brand-500" />
          Mechanicy
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {mechanics.map(m => {
            const activeRepairs = orders.filter(o => o.assignedMechanicId === m.id && o.status !== 'zakonczone');

            return (
              <div
                key={m.id}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-base text-white shadow-lg"
                    style={{ backgroundColor: m.color }}
                  >
                    {m.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{m.name}</h4>
                    <p className="text-xs text-slate-500">{m.role}</p>
                  </div>
                </div>

                <div className="text-xs space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <p className="text-slate-500">
                    Specjalizacja: <strong className="text-slate-800">{m.specialization}</strong>
                  </p>
                  <p className="text-slate-500 flex items-center gap-1.5">
                    <Phone className="w-3 h-3 text-brand-600" /> {m.phone}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Aktywne naprawy:</span>
                  <span className="font-bold font-mono px-2 py-0.5 rounded-full bg-white border border-slate-300 text-slate-900">
                    {activeRepairs.length} {activeRepairs.length === 1 ? 'auto' : 'auta'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

