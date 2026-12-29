import React, { useEffect, useState } from 'react';
import { Building2, Save } from 'lucide-react';
import { useWorkshop } from '../../context/WorkshopContext';

/** Dane firmy widoczne na stronie publicznej i wydrukach oraz stawka godzinowa i VAT. */
export const CompanyPanel: React.FC = () => {
  const { settings, updateSettings } = useWorkshop();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => setForm(settings), [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
    } catch {
      // komunikat pokazał już kontekst
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveSettings}
      className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Building2 className="w-4 h-4 text-brand-600" />
          Dane firmy
        </h3>
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-all whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Zapisywanie...' : 'Zapisz ustawienia'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        <div>
          <label className="text-slate-500 block mb-1">Nazwa warsztatu</label>
          <input
            type="text"
            value={form.workshopName}
            onChange={(e) => setForm({ ...form, workshopName: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
        </div>
        <div className="md:col-span-2">
          <label className="text-slate-500 block mb-1">Podtytuł / Specjalizacja</label>
          <input
            type="text"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
        </div>
        <div>
          <label className="text-slate-500 block mb-1">Adres warsztatu</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
        </div>
        <div>
          <label className="text-slate-500 block mb-1">Telefon</label>
          <input
            type="text"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
        </div>
        <div>
          <label className="text-slate-500 block mb-1">E-mail kontaktowy</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
        </div>
        <div>
          <label className="text-slate-500 block mb-1">NIP</label>
          <input
            type="text"
            value={form.nip}
            onChange={(e) => setForm({ ...form, nip: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
          />
        </div>
        <div>
          <label className="text-slate-500 block mb-1">REGON</label>
          <input
            type="text"
            value={form.regon}
            onChange={(e) => setForm({ ...form, regon: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
          />
        </div>
        <div>
          <label className="text-slate-500 block mb-1">Godziny otwarcia</label>
          <input
            type="text"
            value={form.openingHours}
            onChange={(e) => setForm({ ...form, openingHours: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
        </div>
        <div className="md:col-span-2">
          <label className="text-slate-500 block mb-1">Numer rachunku bankowego (do przelewów)</label>
          <input
            type="text"
            value={form.bankAccount}
            onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-slate-500 block mb-1">Stawka rbh (zł)</label>
            <input
              type="number"
              min={1}
              required
              value={form.defaultHourlyRate || ''}
              onChange={(e) => setForm({ ...form, defaultHourlyRate: Number(e.target.value) })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
            />
          </div>
          <div>
            <label className="text-slate-500 block mb-1">VAT (%)</label>
            <input
              type="number"
              min={0}
              max={50}
              required
              value={form.vatRate}
              onChange={(e) => setForm({ ...form, vatRate: Number(e.target.value) })}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
            />
          </div>
        </div>
      </div>
    </form>
  );
};
