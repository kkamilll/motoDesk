import React, { useState, useEffect } from 'react';
import { WorkshopProvider, useWorkshop, type AppView } from './context/WorkshopContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/Dashboard/DashboardView';
import { OrdersView } from './components/Orders/OrdersView';
import { CalendarView } from './components/Calendar/CalendarView';
import { CustomerListView } from './components/Customers/CustomerListView';
import { InventoryView } from './components/Inventory/InventoryView';
import { BaysView } from './components/Bays/BaysView';
import { ReportsView } from './components/Reports/ReportsView';
import { SettingsView } from './components/Settings/SettingsView';
import { OrderDetailsModal } from './components/Orders/OrderDetailsModal';
import { ClientReportModal } from './components/Orders/ClientReportModal';
import { NewOrderModal } from './components/Orders/NewOrderModal';
import { PrintOrderInvoice } from './components/Print/PrintOrderInvoice';
import { AuthScreen } from './components/Auth/AuthScreen';
import { PublicStatusPage } from './components/Public/PublicStatusPage';
import { LandingPage } from './components/Public/LandingPage';
import { IS_DEMO } from './api/client';
import { appUrl, currentPath } from './paths';
import {
  CheckCircle2,
  AlertCircle,
  Info,
  LayoutDashboard,
  ClipboardList,
  Users,
  Package,
  Menu
} from 'lucide-react';

function extractPublicTrackingCodeFromUrl(): string | null {
  const match = currentPath().match(/^\/status\/([^/]+)$/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1]; // uszkodzony link nie może wywrócić strony
  }
}

const MOBILE_TABS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Pulpit', icon: LayoutDashboard },
  { id: 'orders', label: 'Zlecenia', icon: ClipboardList },
  { id: 'customers', label: 'Klienci', icon: Users },
  { id: 'inventory', label: 'Magazyn', icon: Package }
];

const AppContent: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    currentUser,
    authLoading,
    setCurrentUser,
    toast
  } = useWorkshop();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [publicTrackCode, setPublicTrackCode] = useState<string | null>(() =>
    extractPublicTrackingCodeFromUrl()
  );
  const [showStaffLogin, setShowStaffLogin] = useState<boolean>(() =>
    /^\/(panel|login)/i.test(currentPath())
  );

  useEffect(() => {
    const onPopState = () => {
      setPublicTrackCode(extractPublicTrackingCodeFromUrl());
      setShowStaffLogin(/^\/(panel|login)/i.test(currentPath()));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openPublicTracker = (code: string) => {
    window.history.pushState(null, '', appUrl(`/status/${encodeURIComponent(code)}`));
    setPublicTrackCode(code);
  };

  const closePublicTracker = () => {
    window.history.pushState(null, '', appUrl('/'));
    setPublicTrackCode(null);
  };

  const openStaffLogin = () => {
    window.history.pushState(null, '', appUrl('/panel'));
    setShowStaffLogin(true);
  };

  const backToLanding = () => {
    window.history.pushState(null, '', appUrl('/'));
    setShowStaffLogin(false);
  };

  if (publicTrackCode) {
    return (
      <PublicStatusPage
        initialCode={publicTrackCode}
        onBackToLogin={closePublicTracker}
      />
    );
  }

  if (authLoading) {
    return (
      <div className="app-shell min-h-screen text-slate-500 flex flex-col items-center justify-center gap-3 text-sm font-medium">
        <span className="w-9 h-9 rounded-full border-[3px] border-brand-200 border-t-brand-600 animate-spin" />
        Ładowanie systemu...
      </div>
    );
  }

  if (!currentUser) {
    if (showStaffLogin) {
      return (
        <AuthScreen
          onAuthenticated={(user) => {
            setCurrentUser(user);
            if (!currentPath().startsWith('/panel')) window.history.replaceState(null, '', appUrl('/panel'));
          }}
          onOpenPublicTracker={openPublicTracker}
          onBackToSite={backToLanding}
        />
      );
    }
    return (
      <LandingPage
        onOpenStaffLogin={openStaffLogin}
        onOpenPublicTracker={openPublicTracker}
      />
    );
  }

  return (
    <div className="app-shell min-h-screen text-slate-900 flex flex-col overflow-x-clip">
      {/* Top Navbar */}
      <Navbar />

      {/* Main Workspace: Sidebar + Content (min-w-0 prevents flex horizontal blowout!) */}
      <div className="flex-1 flex w-full min-w-0">
        <Sidebar
          isOpen={isMobileSidebarOpen}
          onClose={() => setIsMobileSidebarOpen(false)}
        />

        <main className="flex-1 min-w-0 w-full p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
          <div className="w-full min-w-0">
            {currentView === 'dashboard' && <DashboardView />}
            {currentView === 'orders' && <OrdersView />}
            {currentView === 'calendar' && <CalendarView />}
            {currentView === 'customers' && <CustomerListView />}
            {currentView === 'inventory' && <InventoryView />}
            {currentView === 'bays' && <BaysView />}
            {currentView === 'reports' && currentUser?.role !== 'mechanik' && <ReportsView />}
            {currentView === 'settings' && <SettingsView />}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/85 backdrop-blur-xl border-t border-slate-200/70 px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)]">
        {MOBILE_TABS.map(tab => {
          const Icon = tab.icon;
          const active = currentView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setCurrentView(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                active ? 'text-brand-600 bg-brand-50 ring-1 ring-brand-100' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-semibold text-slate-500"
        >
          <Menu className="w-5 h-5 mb-0.5" />
          <span>Więcej</span>
        </button>
      </nav>

      {/* Modals & Print Overlays */}
      <OrderDetailsModal />
      <ClientReportModal />
      <NewOrderModal />
      <PrintOrderInvoice />

      {/* Live Toast Notifications */}
      {toast && (
        <div
          key={toast.id}
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          className={`no-print animate-toast-in fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-[70] flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-xl text-sm font-semibold max-w-sm ${
            toast.type === 'error'
              ? 'bg-rose-600 border-rose-700 text-white'
              : toast.type === 'info'
              ? 'bg-slate-900 border-slate-700 text-white'
              : 'bg-emerald-600 border-emerald-700 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
          ) : toast.type === 'info' ? (
            <Info className="w-4 h-4 text-cyan-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};

const App: React.FC = () => {
  return (
    <WorkshopProvider>
      {IS_DEMO && (
        <div role="note" className="no-print bg-ink-900 text-slate-200 text-xs text-center px-4 py-2">
          Wersja demonstracyjna: fikcyjny warsztat, a zmiany zapisują się tylko w tej przeglądarce.
        </div>
      )}
      <AppContent />
    </WorkshopProvider>
  );
};

export default App;
