import React from 'react';
import { ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client';
import type { UserAccount, UserRole } from '../types/workshop';

const ROLES: Array<{ role: UserRole; label: string; hint: string }> = [
  { role: 'admin', label: 'Administrator', hint: 'Pełny dostęp' },
  { role: 'doradca', label: 'Doradca', hint: 'Klienci, zlecenia, rozliczenia, magazyn' },
  { role: 'mechanik', label: 'Mechanik', hint: 'Naprawy i czas pracy' }
];

/** Wybór roli zamiast hasła — w wersji demo nikt nie powinien wpisywać prawdziwych danych logowania. */
export const DemoLogin: React.FC<{ onAuthenticated: (user: UserAccount) => void }> = ({ onAuthenticated }) => {
  const enter = async (role: UserRole) => {
    const { user } = await apiRequest<{ user: UserAccount }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ role })
    });
    onAuthenticated(user);
  };

  return (
    <div>
      <h2 className="text-2xl font-black text-slate-900 mb-1">Wejdź do wersji demo</h2>
      <p className="text-sm text-slate-500 mb-6">Wybierz rolę. Hasło nie jest potrzebne.</p>
      <div className="space-y-3">
        {ROLES.map(({ role, label, hint }) => (
          <button
            key={role}
            type="button"
            onClick={() => void enter(role)}
            className="w-full flex items-center justify-between gap-3 text-left px-4 py-3 rounded-xl bg-slate-50 border border-slate-300 hover:border-brand-500 transition-colors"
          >
            <span>
              <span className="block text-sm font-bold text-slate-900">{label}</span>
              <span className="block text-xs text-slate-500">{hint}</span>
            </span>
            <ArrowRight className="w-4 h-4 text-brand-600 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
};
