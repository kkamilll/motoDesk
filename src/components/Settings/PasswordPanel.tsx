import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useWorkshop } from '../../context/WorkshopContext';
import { PASSWORD_MIN } from './passwordPolicy';

export const PasswordPanel: React.FC = () => {
  const { showToast } = useWorkshop();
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

  return (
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
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="sm:col-span-4 bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
        />
        <input
          type="password"
          required
          minLength={PASSWORD_MIN}
          autoComplete="new-password"
          placeholder={`Nowe hasło (min. ${PASSWORD_MIN} znaków, litery i cyfry)`}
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
  );
};
