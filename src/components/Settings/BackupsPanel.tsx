import React, { useCallback, useEffect, useState } from 'react';
import { DatabaseBackup, Download, Plus } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useWorkshop } from '../../context/WorkshopContext';

interface BackupInfo {
  name: string;
  size: number;
  createdAt: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function labelFor(name: string): string {
  if (name.includes('przed-importem')) return 'przed importem';
  if (name.includes('przed-resetem')) return 'przed resetem';
  if (name.includes('reczna')) return 'ręczna';
  return 'automatyczna';
}

/** Lista automatycznych kopii bazy zapisanych na serwerze (tylko administrator). */
export const BackupsPanel: React.FC = () => {
  const { showToast } = useWorkshop();
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiRequest<BackupInfo[]>('/api/backups')
      .then(setBackups)
      .catch(() => setBackups([]));
  }, []);

  useEffect(load, [load]);

  const createNow = async () => {
    setBusy(true);
    try {
      await apiRequest<BackupInfo>('/api/backups', { method: 'POST' });
      showToast('Utworzono kopię zapasową.');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd tworzenia kopii.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 p-5 rounded-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <DatabaseBackup className="w-4 h-4 text-sky-600" />
          Kopie zapasowe ({backups.length})
        </h3>
        <button
          onClick={() => void createNow()}
          disabled={busy}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold rounded-lg"
        >
          <Plus className="w-3.5 h-3.5" /> Utwórz teraz
        </button>
      </div>
      <p className="text-[11px] text-slate-500">Automatycznie raz dziennie oraz przed każdym importem i resetem. Kopia nie zawiera zdjęć z protokołów ani kont pracowników.</p>

      {backups.length === 0 ? (
        <div className="text-xs text-slate-500 py-3 text-center">Brak kopii.</div>
      ) : (
        <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto -mx-1">
          {backups.map(b => (
            <li key={b.name} className="flex items-center justify-between gap-2 px-1 py-2 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-slate-800">
                  {new Date(b.createdAt).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })}
                </div>
                <div className="text-slate-500">
                  {labelFor(b.name)} • {formatSize(b.size)}
                </div>
              </div>
              <a
                href={`/api/backups/${encodeURIComponent(b.name)}`}
                download={b.name}
                className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg"
              >
                <Download className="w-3.5 h-3.5" /> Pobierz
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
