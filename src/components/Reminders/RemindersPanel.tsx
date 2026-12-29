import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { LicensePlate } from '../Common/LicensePlate';
import {
  Bell,
  Plus,
  Phone,
  MessageSquare,
  Mail,
  CheckCircle2,
  Trash2,
  Calendar
} from 'lucide-react';

const QUICK_TITLES = [
  'Wymiana oleju i filtrów',
  'Kontrola hamulców / tarcz',
  'Przegląd okresowy przed trasą',
  'Serwis klimatyzacji',
  'Sezonowa wymiana opon'
];

export const RemindersPanel: React.FC = () => {
  const {
    reminders,
    vehicles,
    addReminder,
    updateReminder,
    deleteReminder,
    getVehicle,
    getCustomer,
    settings,
    showToast,
    canManage
  } = useWorkshop();

  const [isAdding, setIsAdding] = useState(false);
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || '');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  });
  const [dueMileage, setDueMileage] = useState('');
  const [notes, setNotes] = useState('');

  const activeReminders = reminders.filter(r => r.status !== 'zrealizowane');
  const todayStr = new Date().toISOString().split('T')[0];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || !title.trim() || !dueDate) return;
    await addReminder({
      vehicleId,
      title: title.trim(),
      dueDate,
      dueMileage: dueMileage ? parseInt(dueMileage) : undefined,
      notes: notes.trim() || undefined
    });
    setTitle('');
    setDueMileage('');
    setNotes('');
    setIsAdding(false);
  };

  const handleCopySms = async (remId: string, customerName: string, vehicleLabel: string, plate: string, remTitle: string, date: string) => {
    const text = `Dzień dobry ${customerName.split(' ')[0]}! Przypominamy o terminie (${date}): ${remTitle} dla pojazdu ${vehicleLabel} (${plate}). Zapraszamy do kontaktu: ${settings.phone} — ${settings.workshopName}.`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Skopiowano treść SMS i oznaczono jako wysłane!');
    } catch {
      window.prompt('Skopiuj treść SMS:', text);
    }
    await updateReminder(remId, { status: 'wyslane' });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-slate-900">
              Przypomnienia ({activeReminders.length})
            </h2>
          </div>
        </div>

        <button
          onClick={() => {
            if (!vehicleId && vehicles[0]) setVehicleId(vehicles[0].id);
            setIsAdding(!isAdding);
          }}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{isAdding ? 'Ukryj formularz' : 'Dodaj przypomnienie'}</span>
        </button>
      </div>

      {/* Add Reminder Form */}
      {isAdding && (
        <form onSubmit={handleAdd} className="p-4 sm:p-5 bg-amber-50/50 border-b border-amber-200 space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TITLES.map(q => (
              <button
                key={q}
                type="button"
                onClick={() => setTitle(q)}
                className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-200 text-amber-900 font-semibold rounded-lg text-[11px] transition-colors"
              >
                + {q}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4">
              <label className="font-bold text-slate-700 block mb-1">Pojazd *</label>
              <select
                required
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900"
              >
                <option value="">-- Wybierz pojazd --</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.make} {v.model} ({v.plateNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-4">
              <label className="font-bold text-slate-700 block mb-1">Czego dotyczy przypomnienie *</label>
              <input
                type="text"
                required
                placeholder="np. Wymiana oleju i filtrów"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Data *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900"
              />
            </div>
            <div className="lg:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Przebieg (km)</label>
              <input
                type="number"
                placeholder="np. 200000"
                value={dueMileage}
                onChange={(e) => setDueMileage(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-mono text-slate-900"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Dodatkowa uwaga (opcjonalnie)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="flex-1 bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900"
            />
            <button
              type="submit"
              className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl whitespace-nowrap"
            >
              Zapisz przypomnienie
            </button>
          </div>
        </form>
      )}

      {/* Reminders List */}
      {activeReminders.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400">
          Brak zaplanowanych przypomnień. Kliknij „Dodaj przypomnienie”, aby zaplanować kontakt z klientem.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {activeReminders.map(rem => {
            const vehicle = getVehicle(rem.vehicleId);
            const customer = getCustomer(rem.customerId);
            const isOverdue = rem.dueDate < todayStr;
            const vehicleLabel = vehicle ? `${vehicle.make} ${vehicle.model}` : 'Pojazd';
            const mailSubject = encodeURIComponent(`Przypomnienie serwisowe: ${rem.title} (${vehicle?.plateNumber || ''})`);
            const mailBody = encodeURIComponent(
              `Dzień dobry ${customer?.name || ''},\n\nPrzypominamy o zbliżającym się terminie (${rem.dueDate}): ${rem.title} dla pojazdu ${vehicleLabel} (${vehicle?.plateNumber || ''}).\n\nZapraszamy do kontaktu w celu umówienia dogodnej godziny:\nTel: ${settings.phone}\n${settings.workshopName}`
            );

            return (
              <div
                key={rem.id}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-xs"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-bold px-2.5 py-0.5 rounded-lg border ${
                        isOverdue
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : rem.status === 'wyslane'
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      <Calendar className="w-3 h-3" />
                      {rem.dueDate} {isOverdue ? '(Zaległe!)' : rem.status === 'wyslane' ? '(Wysłane)' : ''}
                    </span>
                    {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
                    <span className="font-extrabold text-sm text-slate-900">{vehicleLabel}</span>
                    {rem.dueMileage && (
                      <span className="font-mono text-[11px] text-slate-500">
                        • przy {rem.dueMileage.toLocaleString('pl-PL')} km
                      </span>
                    )}
                  </div>

                  <div className="font-bold text-slate-800 text-sm">{rem.title}</div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
                    <span className="font-semibold text-slate-700">{customer?.name}</span>
                    {customer?.phone && <span className="font-mono">{customer.phone}</span>}
                    {rem.notes && <span className="italic text-slate-500">„{rem.notes}”</span>}
                  </div>
                </div>

                {/* Responsive Action Buttons (2-col touch grid on mobile, inline flex on desktop) */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  {customer?.phone && (
                    <a
                      href={`tel:${customer.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5 text-brand-600" />
                      <span>Zadzwoń</span>
                    </a>
                  )}
                  <button
                    onClick={() =>
                      void handleCopySms(
                        rem.id,
                        customer?.name || '',
                        vehicleLabel,
                        vehicle?.plateNumber || '',
                        rem.title,
                        rem.dueDate
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 font-bold rounded-xl transition-colors whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Kopiuj SMS</span>
                  </button>
                  {customer?.email && (
                    <a
                      href={`mailto:${encodeURIComponent(customer.email)}?subject=${mailSubject}&body=${mailBody}`}
                      onClick={() => void updateReminder(rem.id, { status: 'wyslane' })}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5 text-slate-600" />
                      <span>E-mail</span>
                    </a>
                  )}
                  <button
                    onClick={() => {
                      void updateReminder(rem.id, { status: 'zrealizowane' });
                      showToast('Oznaczono przypomnienie jako zrealizowane.');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Gotowe</span>
                  </button>
                  {canManage && (
                    <button
                      onClick={() => {
                        if (window.confirm(`Usunąć przypomnienie „${rem.title}”?`)) void deleteReminder(rem.id);
                      }}
                      className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-slate-200 sm:border-transparent"
                      title="Usuń przypomnienie"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="sm:hidden text-xs font-semibold">Usuń przypomnienie</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
