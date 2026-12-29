import React, { useState } from 'react';
import { Pencil, Plus, Trash2, Wrench, X } from 'lucide-react';
import { useWorkshop } from '../../context/WorkshopContext';
import type { Mechanic } from '../../types/workshop';

export const MechanicsPanel: React.FC = () => {
  const { mechanics, addMechanic, updateMechanic, deleteMechanic, canManage, isAdmin } = useWorkshop();
  const [mechName, setMechName] = useState('');
  const [mechRole, setMechRole] = useState('Mechanik Samochodowy');
  const [mechPhone, setMechPhone] = useState('+48 ');
  const [mechSpec, setMechSpec] = useState('');
  const [mechColor, setMechColor] = useState('#f97316');
  const [editingMechId, setEditingMechId] = useState<string | null>(null);

  const resetMechForm = () => {
    setEditingMechId(null);
    setMechName('');
    setMechRole('Mechanik Samochodowy');
    setMechPhone('+48 ');
    setMechSpec('');
    setMechColor('#f97316');
  };

  const startEditMechanic = (m: Mechanic) => {
    setEditingMechId(m.id);
    setMechName(m.name);
    setMechRole(m.role);
    setMechPhone(m.phone);
    setMechSpec(m.specialization);
    setMechColor(m.color);
  };

  const handleAddMechanic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mechName.trim()) return;
    const data = {
      name: mechName.trim(),
      role: mechRole.trim() || 'Mechanik',
      phone: mechPhone.trim(),
      specialization: mechSpec.trim() || 'Mechanika ogólna',
      color: mechColor
    };
    try {
      if (editingMechId) {
        await updateMechanic(editingMechId, data);
      } else {
        await addMechanic(data);
      }
      resetMechForm();
    } catch {
      // błąd pokazany jako toast
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
      <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
        <Wrench className="w-4 h-4 text-sky-600" />
        Mechanicy ({mechanics.length})
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {mechanics.map(m => (
          <div key={m.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold shrink-0" style={{ backgroundColor: m.color }}>
                {m.name.split(' ').map(s => s[0]).join('')}
              </span>
              <div className="truncate">
                <div className="font-bold text-slate-900 truncate">{m.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{m.specialization}</div>
              </div>
            </div>
            <div className="flex items-center shrink-0">
              {canManage && (
                <button
                  onClick={() => startEditMechanic(m)}
                  className="p-1.5 text-slate-500 hover:text-brand-600 rounded-lg"
                  title="Edytuj mechanika"
                  aria-label={`Edytuj mechanika ${m.name}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              {isAdmin && (
                <button
                  onClick={() => {
                    if (window.confirm(`Usunąć mechanika ${m.name}?`)) void deleteMechanic(m.id);
                  }}
                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg"
                  title="Usuń mechanika"
                  aria-label={`Usuń mechanika ${m.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleAddMechanic} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-3 border-t border-slate-200 text-xs">
        <input
          type="text"
          placeholder="Imię i nazwisko mechanika"
          value={mechName}
          onChange={(e) => setMechName(e.target.value)}
          className="lg:col-span-3 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
        />
        <input
          type="text"
          placeholder="Stanowisko"
          value={mechRole}
          onChange={(e) => setMechRole(e.target.value)}
          className="lg:col-span-2 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
        />
        <input
          type="tel"
          placeholder="Telefon"
          value={mechPhone}
          onChange={(e) => setMechPhone(e.target.value)}
          className="lg:col-span-2 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
        />
        <input
          type="text"
          placeholder="Specjalizacja"
          value={mechSpec}
          onChange={(e) => setMechSpec(e.target.value)}
          className="lg:col-span-2 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
        />
        <div className="flex gap-2 lg:col-span-3">
          <input
            type="color"
            value={mechColor}
            onChange={(e) => setMechColor(e.target.value)}
            className="h-10 w-12 shrink-0 bg-slate-50 border border-slate-300 rounded-xl p-1 cursor-pointer"
            title="Kolor mechanika"
          />
          <button
            type="submit"
            className="flex-1 flex items-center justify-center gap-1 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl px-3 py-2.5"
          >
            {editingMechId ? (
              'Zapisz'
            ) : (
              <>
                <Plus className="w-4 h-4" /> Dodaj
              </>
            )}
          </button>
          {editingMechId && (
            <button
              type="button"
              onClick={resetMechForm}
              className="px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl"
              title="Anuluj edycję"
              aria-label="Anuluj edycję"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
