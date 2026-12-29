import React, { useEffect, useState } from 'react';
import {
  Wrench,
  Car,
  CheckCircle2,
  Clock,
  Phone,
  MapPin,
  Mail,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  ThumbsUp,
  Search
} from 'lucide-react';
import type { OrderStatus } from '../../types/workshop';
import { formatCurrency, formatDate, STATUS_CONFIG } from '../../utils/formatters';
import { apiRequest } from '../../api/client';
import { LicensePlate } from '../Common/LicensePlate';

interface PublicOrderPayload {
  orderNumber: string;
  trackingCode: string;
  status: OrderStatus;
  description: string;
  customerIssues?: string[];
  diagnosis?: string;
  workPerformed?: string;
  recommendations?: string;
  estimatedCompletionDate?: string;
  completedDate?: string;
  createdAt: string;
  updatedAt: string;
  paymentStatus: 'nieoplacone' | 'czesciowo' | 'oplacone';
  customerApproved: boolean;
  customerApprovedAt?: string;
  laborItems: Array<{ id: string; description: string; hours: number; total: number }>;
  partItems: Array<{ id: string; name: string; quantity: number; total: number; status: string }>;
  totalLabor: number;
  totalParts: number;
  grandTotal: number;
  vehicle: {
    make: string;
    model: string;
    year: number;
    plateNumber: string;
    mileage: number;
  } | null;
  workshop: {
    workshopName: string;
    subtitle: string;
    address: string;
    phone: string;
    email: string;
    openingHours: string;
  };
}

const TIMELINE_STEPS: OrderStatus[] = [
  'nowe',
  'diagnoza',
  'czesci',
  'w_trakcie',
  'kontrola',
  'gotowe',
  'zakonczone'
];

/** Krótkie nazwy etapów mieszczące się pod paskiem postępu. */
const STEP_LABELS: Record<OrderStatus, string> = {
  nowe: 'Przyjęte',
  diagnoza: 'Diagnoza',
  czesci: 'Części',
  w_trakcie: 'Naprawa',
  kontrola: 'Kontrola',
  gotowe: 'Gotowe',
  zakonczone: 'Wydane'
};

interface PublicStatusPageProps {
  initialCode: string;
  onBackToLogin: () => void;
}

export const PublicStatusPage: React.FC<PublicStatusPageProps> = ({ initialCode, onBackToLogin }) => {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [data, setData] = useState<PublicOrderPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  const loadOrder = async (code: string) => {
    setLoading(true);
    setError(null);
    setApproveError(null);
    try {
      const payload = await apiRequest<PublicOrderPayload>(
        `/api/public/track/${encodeURIComponent(code.trim())}`
      );
      setData(payload);
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Błąd pobierania statusu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      void loadOrder(initialCode);
    }
  }, [initialCode]);

  const handleApprove = async () => {
    if (!data) return;
    setApproving(true);
    setApproveError(null);
    try {
      const body = await apiRequest<{ customerApproved: boolean; customerApprovedAt: string }>(
        `/api/public/track/${encodeURIComponent(data.trackingCode)}/approve`,
        { method: 'POST', body: JSON.stringify({ grandTotal: data.grandTotal }) }
      );
      setData(prev => (prev ? { ...prev, ...body } : prev));
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : 'Nie udało się zaakceptować kosztorysu.');
    } finally {
      setApproving(false);
    }
  };

  const currentStepIndex = data ? TIMELINE_STEPS.indexOf(data.status) : -1;

  return (
    <div className="app-shell min-h-screen text-slate-900 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onBackToLogin}
            className="flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-slate-950 bg-white border border-slate-200 px-3.5 py-2 rounded-xl shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Powrót na stronę główną</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (codeInput.trim()) {
                window.history.replaceState(null, '', `/status/${encodeURIComponent(codeInput.trim().toUpperCase())}`);
                void loadOrder(codeInput.trim());
              }
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Kod zlecenia..."
                className="bg-white border border-slate-300 pl-8 pr-3 py-1.5 rounded-xl text-xs font-mono uppercase text-slate-900 focus:outline-none focus:border-brand-500"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
            >
              Szukaj
            </button>
          </form>
        </div>

        {loading && (
          <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-sm text-slate-500 shadow-sm">
            Ładowanie statusu naprawy...
          </div>
        )}

        {!loading && error && (
          <div className="bg-white border border-rose-200 rounded-3xl p-10 text-center space-y-3 shadow-sm">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">{error}</h2>
            <p className="text-xs text-slate-500">
              Sprawdź poprawność kodu z potwierdzenia przyjęcia pojazdu.
            </p>
          </div>
        )}

        {!loading && data && (
          <>
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-brand-600 flex items-center justify-center text-white shadow-md">
                    <Wrench className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-xl font-black text-slate-900">{data.workshop.workshopName}</h1>
                    <p className="text-xs text-slate-500">{data.workshop.subtitle}</p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">Zlecenie serwisowe</span>
                  <span className="font-mono font-black text-base text-brand-600">{data.orderNumber}</span>
                  <div className="text-[11px] text-slate-400 font-mono">Kod: {data.trackingCode}</div>
                </div>
              </div>

              {data.vehicle && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600">
                      <Car className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-base text-slate-900">
                        {data.vehicle.make} {data.vehicle.model} ({data.vehicle.year})
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <LicensePlate plateNumber={data.vehicle.plateNumber} size="sm" />
                        <span className="text-xs text-slate-500 font-mono">
                          Przebieg: {data.vehicle.mileage.toLocaleString('pl-PL')} km
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${STATUS_CONFIG[data.status].bg} ${STATUS_CONFIG[data.status].text} ${STATUS_CONFIG[data.status].border}`}>
                      <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[data.status].dot}`} />
                      {STATUS_CONFIG[data.status].label}
                    </span>
                    <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-end gap-1">
                      <Clock className="w-3 h-3" />
                      Aktualizacja: {formatDate(data.updatedAt)}
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2">
                <div className="sm:hidden flex justify-between text-xs mb-2">
                  <span className="font-bold text-brand-600">{STEP_LABELS[data.status]}</span>
                  <span className="text-slate-500">Etap {currentStepIndex + 1} z {TIMELINE_STEPS.length}</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {TIMELINE_STEPS.map((st, idx) => {
                    const done = idx <= currentStepIndex;
                    const active = idx === currentStepIndex;
                    return (
                      <div key={st} className="space-y-1.5">
                        <div
                          className={`h-2.5 rounded-full transition-all ${
                            active
                              ? 'bg-brand-500'
                              : done
                              ? 'bg-emerald-500'
                              : 'bg-slate-200'
                          }`}
                        />
                        <div
                          className={`text-[11px] text-center leading-tight hidden sm:block ${
                            active
                              ? 'text-brand-600 font-bold'
                              : done
                              ? 'text-slate-700 font-medium'
                              : 'text-slate-400'
                          }`}
                        >
                          {STEP_LABELS[st]}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">1. Zgłoszony zakres</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{data.description}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">2. Diagnoza warsztatowa</h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {data.diagnosis || 'Pojazd jest w trakcie weryfikacji przez mechanika.'}
                </p>
              </div>
            </div>

            {(data.workPerformed || data.recommendations) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.workPerformed && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-2 shadow-sm">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                      3. Co zostało wykonane
                    </h3>
                    <p className="text-xs text-emerald-950 leading-relaxed">{data.workPerformed}</p>
                  </div>
                )}
                {data.recommendations && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2 shadow-sm">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      4. Zalecenia po naprawie
                    </h3>
                    <p className="text-xs text-amber-950 leading-relaxed">{data.recommendations}</p>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-base text-slate-900">Kosztorys naprawy</h3>
                {data.customerApproved ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4" />
                    Kosztorys zaakceptowany online
                  </span>
                ) : (
                  data.grandTotal > 0 && (
                    <button
                      onClick={handleApprove}
                      disabled={approving}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition-all shadow-sm"
                    >
                      <ThumbsUp className="w-4 h-4" />
                      <span>{approving ? 'Zapisywanie...' : 'Akceptuję kosztorys naprawy'}</span>
                    </button>
                  )
                )}
              </div>

              {approveError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{approveError}</span>
                </div>
              )}

              {data.laborItems.length === 0 && data.partItems.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-300 rounded-2xl">
                  Kosztorys jest aktualnie przygotowywany przez doradcę serwisowego.
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.laborItems.map(l => (
                    <div key={l.id} className="flex justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <span className="text-slate-800 font-medium">[Usługa] {l.description} ({l.hours} rbh)</span>
                      <span className="font-mono font-bold text-slate-900">{formatCurrency(l.total)}</span>
                    </div>
                  ))}
                  {data.partItems.map(p => (
                    <div key={p.id} className="flex justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <span className="text-slate-800 font-medium">[Część] {p.name} ({p.quantity} szt.)</span>
                      <span className="font-mono font-bold text-slate-900">{formatCurrency(p.total)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-3 mt-2 border-t border-slate-200">
                    <span className="text-slate-600 font-bold">ŁĄCZNA KWOTA BRUTTO:</span>
                    <span className="text-xl font-black font-mono text-brand-600">{formatCurrency(data.grandTotal)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 shadow-sm">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex items-center gap-1.5 font-medium"><Phone className="w-3.5 h-3.5 text-brand-600" /> {data.workshop.phone}</span>
                <span className="flex items-center gap-1.5 font-medium"><Mail className="w-3.5 h-3.5 text-brand-600" /> {data.workshop.email}</span>
                <span className="flex items-center gap-1.5 font-medium"><MapPin className="w-3.5 h-3.5 text-brand-600" /> {data.workshop.address}</span>
              </div>
              <span className="flex items-center gap-1 text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> {data.workshop.openingHours}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
