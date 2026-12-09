import React, { useState, useEffect } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { apiRequest } from '../../api/client';
import type { Mechanic, UserAccount, UserRole, WorkshopSettings } from '../../types/workshop';
import {
  Settings,
  Building2,
  Save,
  Users,
  Wrench,
  Plus,
  Trash2,
  Shield,
  CheckCircle2,
  KeyRound,
  History,
  Pencil,
  X
} from 'lucide-react';
import { formatDate } from '../../utils/formatters';
import { BackupsPanel } from './BackupsPanel';

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    mechanics,
    addMechanic,
    deleteMechanic,
    updateMechanic,
    currentUser,
    showToast
  } = useWorkshop();

  const [form, setForm] = useState<WorkshopSettings>(settings);
  const [saving, setSaving] = useState(false);

  // Mechanics form
  const [mechName, setMechName] = useState('');
  const [mechRole, setMechRole] = useState('Mechanik Samochodowy');
  const [mechPhone, setMechPhone] = useState('+48 ');
  const [mechSpec, setMechSpec] = useState('');
  const [mechColor, setMechColor] = useState('#f97316');
  const [editingMechId, setEditingMechId] = useState<string | null>(null);

  // Users management (Admin)
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; actorEmail: string; actorRole: string; action: string; details: string; createdAt: string }>
  >([]);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('doradca');

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Hasło zostało zmienione. Pozostałe sesje zostały unieważnione.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd zmiany hasła.', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (currentUser?.role === 'admin') {
      apiRequest<UserAccount[]>('/api/users')
        .then(setUsers)
        .catch(() => {});
      apiRequest<Array<{ id: string; actorEmail: string; actorRole: string; action: string; details: string; createdAt: string }>>('/api/audit-logs')
        .then(setAuditLogs)
        .catch(() => {});
    }
  }, [currentUser]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(form);
    } finally {
      setSaving(false);
    }
  };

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

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim() || newUserPass.length < 6) {
      showToast('Uzupełnij imię, e-mail i hasło (min. 6 znaków).', 'error');
      return;
    }
    try {
      const created = await apiRequest<UserAccount>('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          password: newUserPass,
          role: newUserRole
        })
      });
      setUsers(prev => [...prev, created]);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPass('');
      showToast(`Utworzono konto dla ${created.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd tworzenia konta.', 'error');
    }
  };

  const handleUpdateUser = async (
    u: UserAccount,
    patch: { role?: string; password?: string },
    okMsg: string
  ): Promise<boolean> => {
    try {
      const updated = await apiRequest<UserAccount>(`/api/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      setUsers(prev => prev.map(x => (x.id === u.id ? updated : x)));
      showToast(okMsg);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd zapisu konta.', 'error');
      return false;
    }
  };

  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [resetPass, setResetPass] = useState('');

  const handleResetPassword = (u: UserAccount) => {
    setResetPass('');
    setResetTarget(u);
  };

  const submitResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const ok = await handleUpdateUser(resetTarget, { password: resetPass }, `Ustawiono nowe hasło dla ${resetTarget.name}.`);
    if (ok) setResetTarget(null);
  };

  const generatePassword = () => {
    const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.getRandomValues(new Uint32Array(12));
    let pass = Array.from(bytes, b => chars[b % chars.length]).join('');
    if (!/\d/.test(pass)) pass = pass.slice(0, -1) + '7';
    setResetPass(pass);
  };

  const handleDeleteUser = async (id: string) => {
    if (!window.confirm('Usunąć to konto użytkownika?')) return;
    try {
      await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
      setUsers(prev => prev.filter(u => u.id !== id));
      showToast('Konto zostało usunięte.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd usuwania konta.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 p-5 rounded-2xl">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-5 h-5 text-brand-500" />
          Ustawienia
        </h2>
      </div>

      {/* Workshop Company Profile */}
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
                value={form.defaultHourlyRate}
                onChange={(e) => setForm({ ...form, defaultHourlyRate: Number(e.target.value) || 180 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="text-slate-500 block mb-1">VAT (%)</label>
              <input
                type="number"
                value={form.vatRate}
                onChange={(e) => setForm({ ...form, vatRate: Number(e.target.value) || 23 })}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Mechanics Management */}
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
                {currentUser?.role !== 'mechanik' && (
                  <button
                    onClick={() => startEditMechanic(m)}
                    className="p-1.5 text-slate-500 hover:text-brand-600 rounded-lg"
                    title="Edytuj mechanika"
                    aria-label={`Edytuj mechanika ${m.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                {currentUser?.role === 'admin' && (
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

      {/* User Accounts (Admin only) */}
      {currentUser?.role === 'admin' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-600" />
            Konta ({users.length})
          </h3>

          <div className="space-y-2 text-xs">
            {users.map(u => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-brand-600 font-bold">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-2">
                      <span className="truncate">{u.name}</span>
                      {u.id === currentUser.id && (
                        <span className="text-[10px] text-emerald-600 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Ty
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 font-mono text-[11px] truncate">{u.email}</div>
                  </div>
                </div>

                {u.id === currentUser.id ? (
                  <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-white text-sky-600 border border-slate-300 font-bold">
                    {u.role}
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={u.role}
                      onChange={(e) => void handleUpdateUser(u, { role: e.target.value }, `Zmieniono rolę: ${u.name}.`)}
                      className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold"
                      aria-label={`Rola konta ${u.name}`}
                    >
                      <option value="admin">Administrator</option>
                      <option value="doradca">Doradca</option>
                      <option value="mechanik">Mechanik</option>
                    </select>
                    <button
                      onClick={() => handleResetPassword(u)}
                      className="p-1.5 text-slate-500 hover:text-brand-600 rounded-lg"
                      title="Ustaw nowe hasło"
                      aria-label={`Ustaw nowe hasło dla ${u.name}`}
                    >
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg"
                      title="Usuń konto"
                      aria-label={`Usuń konto ${u.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-3 border-t border-slate-200 text-xs">
            <input
              type="text"
              placeholder="Imię i nazwisko"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              className="lg:col-span-3 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
            />
            <input
              type="email"
              placeholder="E-mail logowania"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              className="lg:col-span-3 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
            />
            <input
              type="password"
              placeholder="Hasło (min. 10 znaków)"
              value={newUserPass}
              onChange={(e) => setNewUserPass(e.target.value)}
              className="lg:col-span-2 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
            />
            <select
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value as UserRole)}
              className="lg:col-span-2 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
            >
              <option value="doradca">Doradca</option>
              <option value="mechanik">Mechanik</option>
              <option value="admin">Administrator</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 lg:col-span-2 flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-3 py-2.5"
            >
              <Plus className="w-4 h-4" /> Dodaj konto
            </button>
          </form>
        </div>
      )}

      {/* Password Change */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
      >
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-brand-600" />
          Zmiana hasła
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
          <input
            type="password"
            required
            placeholder="Aktualne hasło"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="sm:col-span-4 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Nowe hasło (min. 10 znaków, litery i cyfry)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="sm:col-span-5 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
          <button
            type="submit"
            disabled={changingPass}
            className="sm:col-span-3 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold rounded-xl px-4 py-2.5"
          >
            {changingPass ? 'Zapisywanie...' : 'Zmień hasło'}
          </button>
        </div>
      </form>

      {currentUser?.role === 'admin' && <BackupsPanel />}

      {/* Security Audit Log (Admin only) */}
      {currentUser?.role === 'admin' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-slate-600" />
            Dziennik zdarzeń ({auditLogs.length})
          </h3>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">Brak zarejestrowanych zdarzeń.</p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
              {auditLogs.map(log => (
                <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-slate-800 mr-2">{log.action}</span>
                    <span className="text-slate-600 break-words">{log.details}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 shrink-0 font-mono">
                    {log.actorEmail} • {formatDate(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {resetTarget && (
        <div
          className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setResetTarget(null)}
        >
          <form
            onSubmit={submitResetPassword}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-2xl shadow-lift p-5 space-y-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-pass-title"
          >
            <div className="flex items-center justify-between">
              <h3 id="reset-pass-title" className="font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-brand-600" /> Nowe hasło
              </h3>
              <button type="button" onClick={() => setResetTarget(null)} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Zamknij">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Dla: <span className="font-semibold text-slate-800">{resetTarget.name}</span> ({resetTarget.email})
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                autoFocus
                autoComplete="new-password"
                value={resetPass}
                onChange={e => setResetPass(e.target.value)}
                placeholder="Min. 10 znaków, litery i cyfry"
                className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono focus:outline-none focus:border-brand-500"
              />
              <button
                type="button"
                onClick={generatePassword}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl whitespace-nowrap"
              >
                Generuj
              </button>
            </div>
            <p className="text-[11px] text-slate-500">Przekaż hasło pracownikowi. Jego obecne sesje zostaną wylogowane.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">
                Anuluj
              </button>
              <button type="submit" disabled={resetPass.length < 8} className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl">
                Zapisz hasło
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
