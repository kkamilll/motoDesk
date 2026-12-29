import React from 'react';
import { IS_DEMO } from '../../api/client';
import { useWorkshop } from '../../context/WorkshopContext';
import { PageHeader } from '../Common/PageHeader';
import { AccountsPanel } from './AccountsPanel';
import { AuditLogPanel } from './AuditLogPanel';
import { BackupsPanel } from './BackupsPanel';
import { CompanyPanel } from './CompanyPanel';
import { MechanicsPanel } from './MechanicsPanel';
import { PasswordPanel } from './PasswordPanel';

export const SettingsView: React.FC = () => {
  const { canManage, isAdmin } = useWorkshop();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Ustawienia"
        subtitle={canManage ? 'Dane firmy, zespół, konta i kopie zapasowe' : 'Twoje konto'}
      />
      {canManage && <CompanyPanel />}
      {canManage && <MechanicsPanel />}
      {/* Demo nie ma kont, haseł ani plików na serwerze */}
      {isAdmin && !IS_DEMO && <AccountsPanel />}
      {!IS_DEMO && <PasswordPanel />}
      {isAdmin && !IS_DEMO && <BackupsPanel />}
      {isAdmin && <AuditLogPanel />}
    </div>
  );
};
