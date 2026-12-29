import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { formatDate } from '../../utils/formatters';

interface AuditLog {
  id: string;
  actorEmail: string;
  action: string;
  details: string;
  createdAt: string;
}

/** Ostatnie zdarzenia bezpieczeństwa i operacje na danych (tylko administrator). */
export const AuditLogPanel: React.FC = () => {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    apiRequest<AuditLog[]>('/api/audit-logs').then(setAuditLogs).catch(() => undefined);
  }, []);

  return (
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
  );
};
