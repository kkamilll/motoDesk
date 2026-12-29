import React, { useState, useEffect } from 'react';
import { Wrench, Lock, Mail, User, ArrowRight, Search, AlertCircle, KeyRound } from 'lucide-react';
import { apiRequest, IS_DEMO } from '../../api/client';
import { DemoLogin } from '../../demo/DemoLogin';
import { appUrl } from '../../paths';
import type { UserAccount } from '../../types/workshop';

interface AuthScreenProps {
  onAuthenticated: (user: UserAccount) => void;
  onOpenPublicTracker: (code: string) => void;
  onBackToSite?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  onOpenPublicTracker,
  onBackToSite
}) => {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [devLogin, setDevLogin] = useState<string>();
  const [requiresSetupToken, setRequiresSetupToken] = useState(false);
  const [setupAvailable, setSetupAvailable] = useState(true);
  const [setupToken, setSetupToken] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');

  useEffect(() => {
    if (IS_DEMO) return;
    apiRequest<{ needsSetup: boolean; devLogin?: string; requiresSetupToken?: boolean; setupAvailable?: boolean }>(
      '/api/auth/setup-status'
    )
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setDevLogin(res.devLogin);
        setRequiresSetupToken(Boolean(res.requiresSetupToken));
        setSetupAvailable(res.setupAvailable !== false);
        if (res.devLogin) setEmail(prev => prev || res.devLogin!);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const body = needsSetup
        ? { name, email, password, ...(requiresSetupToken ? { setupToken } : {}) }
        : { email, password };
      const data = await apiRequest<{ user: UserAccount }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd logowania.');
    } finally {
      setLoading(false);
    }
  };

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingCode.trim()) return;
    onOpenPublicTracker(trackingCode.trim().toUpperCase());
  };

  return (
    <div className="app-shell min-h-screen text-slate-900 flex flex-col justify-center items-center p-4 sm:p-6">
      {onBackToSite && (
        <div className="w-full max-w-4xl mb-4">
          <button
            type="button"
            onClick={onBackToSite}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3.5 py-2 rounded-xl shadow-sm transition-colors"
          >
            ← Wróć na stronę główną warsztatu
          </button>
        </div>
      )}
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 bg-white">
        {/* Left: Deep Graphite Brand Panel with Workshop Photo */}
        <div className="lg:col-span-5 bg-slate-900 text-white p-7 sm:p-8 flex flex-col justify-between space-y-6 relative overflow-hidden">
          <img
            src={appUrl('/images/hero-workshop.jpg')}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-900/85 to-slate-950/95 pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-brand-500 flex items-center justify-center text-white font-black shadow-lg shadow-brand-500/30">
                <Wrench className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-xl tracking-tight text-white">MOTODESK</span>
                </div>
                <span className="text-xs text-slate-400">System Zarządzania Warsztatem</span>
              </div>
            </div>

          </div>

          {/* Public Client Status Lookup */}
          <div className="relative z-10 p-4 bg-slate-900/90 backdrop-blur-sm border border-slate-700 rounded-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-orange-400 uppercase tracking-wider">
              <Search className="w-4 h-4" />
              <span>Status naprawy</span>
            </div>
            <form onSubmit={handleTrackSubmit} className="flex gap-2">
              <input
                type="text"
                placeholder="Kod zlecenia..."
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-600 rounded-xl px-3 py-2 text-xs font-mono uppercase text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl transition-colors shrink-0"
              >
                Sprawdź
              </button>
            </form>
          </div>

        </div>

        {/* Right: Crisp White Login / Setup Form */}
        <div className="lg:col-span-7 bg-white p-7 sm:p-10 flex flex-col justify-center">
          {IS_DEMO ? <DemoLogin onAuthenticated={onAuthenticated} /> : <>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-brand-600 mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>{needsSetup ? 'Pierwsza konfiguracja' : 'Logowanie do systemu'}</span>
          </div>

          <h2 className="text-2xl font-black text-slate-900 mb-1">
            {needsSetup ? 'Utwórz konto Administratora' : 'Zaloguj się do warsztatu'}
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            {needsSetup
              ? 'Jednorazowa konfiguracja pierwszego administratora systemu.'
              : 'Wprowadź swoje dane dostępowe. Konta pracowników zakłada administrator.'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {needsSetup && !setupAvailable && (
            <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Zakładanie konta przez przeglądarkę jest wyłączone. Administrator serwera musi ustawić zmienną{' '}
                <code className="font-mono font-bold">SETUP_TOKEN</code> albo{' '}
                <code className="font-mono font-bold">DEFAULT_ADMIN_EMAIL</code> i{' '}
                <code className="font-mono font-bold">DEFAULT_ADMIN_PASSWORD</code>.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {needsSetup && requiresSetupToken && setupAvailable && (
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Klucz konfiguracyjny <span className="text-slate-400 font-normal">(SETUP_TOKEN z ustawień serwera)</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    autoComplete="off"
                    placeholder="Wklej klucz z panelu hostingu"
                    value={setupToken}
                    onChange={(e) => setSetupToken(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
              </div>
            )}

            {needsSetup && (
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">Imię i nazwisko</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="np. Jan Kowalski"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">Adres e-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="twoj@warsztat.pl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Hasło {needsSetup && <span className="text-slate-400 font-normal">(min. 10 znaków, litery + cyfry)</span>}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  minLength={needsSetup ? 10 : 1}
                  placeholder="••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || (needsSetup && !setupAvailable)}
              className="w-full flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm transition-all shadow-md shadow-brand-600/20"
            >
              <span>
                {loading
                  ? 'Logowanie...'
                  : needsSetup
                  ? 'Zakończ konfigurację'
                  : 'Zaloguj się'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {devLogin && (
            <div className="mt-5 p-3 bg-slate-100 border border-slate-200 rounded-xl text-[11px] text-slate-600 flex items-center justify-between gap-2">
              <span className="font-semibold">Konto DEV:</span>
              <span className="font-mono font-bold text-slate-900">{devLogin} / admin123</span>
            </div>
          )}
          </>}
        </div>
      </div>
    </div>
  );
};
