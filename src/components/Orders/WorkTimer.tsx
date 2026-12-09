import React, { useEffect, useState } from 'react';
import { Play, Square, Timer } from 'lucide-react';
import type { RepairOrder } from '../../types/workshop';
import { useWorkshop } from '../../context/WorkshopContext';

function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Licznik czasu pracy przy zleceniu: start/stop, czas trafia do kosztorysu. */
export const WorkTimer: React.FC<{ order: RepairOrder }> = ({ order }) => {
  const { startTimer, stopTimer } = useWorkshop();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const running = order.activeTimer;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const totalLogged = (order.workSessions || []).reduce((s, w) => s + w.hours, 0);

  const toggle = async () => {
    setBusy(true);
    try {
      if (running) await stopTimer(order.id);
      else await startTimer(order.id);
    } catch {
      // błąd pokazany jako toast
    } finally {
      setBusy(false);
    }
  };

  if (order.status === 'zakonczone' && !running) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl border ${
        running ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            running ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-500'
          }`}
        >
          <Timer className={`w-4 h-4 ${running ? 'animate-pulse' : ''}`} />
        </span>
        <div className="min-w-0">
          {running ? (
            <>
              <div className="font-mono font-black text-lg text-emerald-800 leading-tight">
                {formatElapsed(now - new Date(running.startedAt).getTime())}
              </div>
              <div className="text-xs text-emerald-700 truncate">Pracuje: {running.userName}</div>
            </>
          ) : (
            <>
              <div className="font-bold text-sm text-slate-900">Czas pracy</div>
              <div className="text-xs text-slate-500">
                {totalLogged > 0 ? `Zarejestrowano ${totalLogged.toFixed(1).replace('.', ',')} rbh` : 'Kliknij Start, gdy zaczynasz pracę'}
              </div>
            </>
          )}
        </div>
      </div>
      <button
        onClick={() => void toggle()}
        disabled={busy}
        className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-60 ${
          running ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
        }`}
      >
        {running ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        {running ? 'Stop' : 'Start'}
      </button>
    </div>
  );
};
