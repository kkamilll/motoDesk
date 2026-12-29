import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Plus, Shield, Trash2, Users, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useWorkshop } from '../../context/WorkshopContext';
import { useEscapeKey } from '../../hooks';
import type { UserAccount, UserRole } from '../../types/workshop';
import { PASSWORD_MIN } from './passwordPolicy';

/** Konta pracowników: zakładanie, role, reset hasła (tylko administrator). */
export const AccountsPanel: React.FC = () => {
  const { currentUser, showToast } = useWorkshop();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('doradca');

  useEffect(() => {
    apiRequest<UserAccount[]>('/api/users')
      .then(setUsers)
      .catch(() => showToast('Nie udało się pobrać listy kont.', 'error'));
  }, [showToast]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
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
  useEscapeKey(() => setResetTarget(null), resetTarget !== null);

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
    <>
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
                    {u.id === currentUser?.id && (
                      <span className="text-[11px] text-emerald-600 flex items-center gap-0.5">
                        <CheckCircle2 className="w-3 h-3" /> Ty
                      </span>
                    )}
                  </div>
                  <div className="text-slate-500 font-mono text-[11px] truncate">{u.email}</div>
                </div>
              </div>

              {u.id === currentUser?.id ? (
                <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-white text-sky-600 border border-slate-300 font-bold">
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
            required
            value={newUserName}
            onChange={(e) => setNewUserName(e.target.value)}
            className="lg:col-span-3 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
          <input
            type="email"
            placeholder="E-mail logowania"
            required
            autoComplete="off"
            value={newUserEmail}
            onChange={(e) => setNewUserEmail(e.target.value)}
            className="lg:col-span-3 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
          />
          <input
            type="password"
            placeholder={`Hasło (min. ${PASSWORD_MIN} znaków)`}
            required
            minLength={PASSWORD_MIN}
            autoComplete="new-password"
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

      {resetTarget && (
        <div
          className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <form
            onSubmit={submitResetPassword}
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
                placeholder={`Min. ${PASSWORD_MIN} znaków, litery i cyfry`}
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
              <button type="submit" disabled={resetPass.length < PASSWORD_MIN} className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-bold rounded-xl">
                Zapisz hasło
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
