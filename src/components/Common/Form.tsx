import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useEscapeKey } from '../../hooks';

export const inputClass =
  'w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500';

/** Etykieta połączona z polem — kliknięcie w opis ustawia kursor w polu. */
export const Field: React.FC<{ label: string; className?: string; children: React.ReactNode }> = ({
  label,
  className = '',
  children
}) => (
  <label className={`block text-xs ${className}`}>
    <span className="text-slate-600 font-semibold block mb-1">{label}</span>
    {children}
  </label>
);

interface FormModalProps {
  title: string;
  submitLabel: string;
  onClose: () => void;
  /** Okno zamyka się samo po udanym zapisie; po błędzie zostaje otwarte z wpisanymi danymi. */
  onSubmit: () => Promise<unknown>;
  /** Dodatkowy przycisk po lewej stronie stopki, np. „Usuń”. */
  extraAction?: React.ReactNode;
  children: React.ReactNode;
}

export const FormModal: React.FC<FormModalProps> = ({ title, submitLabel, onClose, onSubmit, extraAction, children }) => {
  const [busy, setBusy] = useState(false);
  useEscapeKey(onClose);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await onSubmit();
      onClose();
    } catch {
      setBusy(false); // komunikat pokazuje kontekst aplikacji
    }
  };

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <form
        onSubmit={e => void handleSubmit(e)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="font-bold text-base text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="p-1.5 -mr-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">{children}</div>
        <div className="flex items-center gap-2 px-5 py-4 border-t border-slate-200 bg-slate-50">
          {extraAction}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-4 py-2 text-slate-600 hover:bg-slate-200 text-sm font-semibold rounded-xl"
          >
            Anuluj
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-bold rounded-xl"
          >
            {busy ? 'Zapisywanie…' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
