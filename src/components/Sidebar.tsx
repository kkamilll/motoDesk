import React from 'react';
import { useWorkshop } from '../context/WorkshopContext';
import { RepairOrder, RepairBay, InventoryItem } from '../types/workshop';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Package,
  Wrench,
  BarChart3,
  Settings,
  CalendarDays,
  X
} from 'lucide-react';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrator',
  doradca: 'Doradca serwisowy',
  mechanik: 'Mechanik'
};

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { currentView, setCurrentView, orders, inventory, bays, bookings, currentUser } = useWorkshop();
  const newBookingsCount = bookings.filter(b => b.status === 'nowe').length;
  const isMechanic = currentUser?.role === 'mechanik';

  const activeOrdersCount = orders.filter((o: RepairOrder) => o.status !== 'zakonczone').length;
  const lowStockCount = inventory.filter((i: InventoryItem) => i.stockQuantity <= i.minStock).length;
  const occupiedBaysCount = bays.filter((b: RepairBay) => b.status === 'zajete').length;

  const menuItems = [
    { id: 'dashboard', label: 'Pulpit', icon: LayoutDashboard, badge: null },
    {
      id: 'orders',
      label: 'Zlecenia',
      icon: ClipboardList,
      badge: activeOrdersCount > 0 ? activeOrdersCount : null,
      badgeColor: 'bg-brand-500 text-white font-bold'
    },
    {
      id: 'calendar',
      label: 'Kalendarz',
      icon: CalendarDays,
      badge: newBookingsCount > 0 ? newBookingsCount : null,
      badgeColor: 'bg-sky-500 text-white font-bold'
    },
    { id: 'customers', label: 'Klienci i pojazdy', icon: Users, badge: null },
    {
      id: 'inventory',
      label: 'Magazyn',
      icon: Package,
      badge: lowStockCount > 0 ? `${lowStockCount}` : null,
      badgeColor: 'bg-amber-400 text-slate-950 font-bold'
    },
    {
      id: 'bays',
      label: 'Stanowiska',
      icon: Wrench,
      badge: `${occupiedBaysCount}/${bays.length}`,
      badgeColor: 'bg-white/10 text-slate-200 font-semibold'
    },
    // Finanse nie są widoczne dla mechaników
    ...(isMechanic ? [] : [{ id: 'reports', label: 'Finanse', icon: BarChart3, badge: null }]),
    { id: 'settings', label: 'Ustawienia', icon: Settings, badge: null }
  ];

  return (
    <>
      {isOpen && onClose && (
        <div
          onClick={onClose}
          className="md:hidden fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40"
        />
      )}

      <aside
        className={`no-print fixed md:sticky top-0 md:top-16 left-0 h-screen md:h-[calc(100vh-64px)] md:self-start w-72 md:w-60 lg:w-64 bg-gradient-to-b from-ink-900 via-ink-900 to-ink-950 text-slate-100 border-r border-white/5 p-4 flex flex-col justify-between shadow-[inset_-1px_0_0_rgba(255,255,255,0.03)] z-50 md:z-30 transition-transform duration-200 ease-in-out select-none shrink-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="space-y-1.5 overflow-y-auto">
          <div className="flex items-center justify-end px-1 md:hidden">
            {onClose && (
              <button
                onClick={onClose}
                className="md:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10"
                aria-label="Zamknij menu"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentView(item.id as any);
                  if (onClose) onClose();
                }}
                className={`group relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-glow font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 transition-colors ${isActive ? 'text-white' : 'text-slate-500 group-hover:text-brand-400'}`} />
                  <span className="truncate">{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${
                      isActive ? 'bg-white/20 text-white font-bold' : item.badgeColor || 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {currentUser && (
          <div className="pt-4 border-t border-white/5 px-2">
            <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
            <div className="text-[11px] text-slate-400">{ROLE_LABELS[currentUser.role]}</div>
          </div>
        )}
      </aside>
    </>
  );
};
