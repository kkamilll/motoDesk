import React, { useState, useEffect } from 'react';
import { useWorkshop } from '../context/WorkshopContext';
import { RepairBay } from '../types/workshop';
import { GlobalSearch } from './Common/GlobalSearch';
import { useTheme } from '../theme';
import {
  Wrench,
  Search,
  Plus,
  Clock,
  Menu,
  LogOut,
  X,
  Moon,
  Sun
} from 'lucide-react';

interface NavbarProps {
  onToggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onToggleSidebar }) => {
  const {
    setIsNewOrderOpen,
    bays,
    setCurrentView,
    currentUser,
    logout,
    settings
  } = useWorkshop();

  const [time, setTime] = useState(new Date());
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const occupiedBaysCount = bays.filter((b: RepairBay) => b.status === 'zajete').length;

  return (
    <header className="no-print h-16 bg-white/80 backdrop-blur-xl backdrop-saturate-150 border-b border-slate-200/70 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-40 shadow-[0_1px_0_rgba(255,255,255,0.6),0_8px_24px_-16px_rgba(15,23,42,0.25)] select-none">
      {/* Left: Mobile hamburger & Brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl shrink-0"
            aria-label="Otwórz menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <div
          onClick={() => setCurrentView('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer group min-w-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 flex items-center justify-center text-white font-black shadow-glow ring-1 ring-white/30 shrink-0 transition-transform group-hover:scale-105">
            <Wrench className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 truncate">
              {settings.workshopName}
            </div>
          </div>
        </div>
      </div>

      {/* Middle: Universal Search */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-2">
        <GlobalSearch />
      </div>

      {/* Right: Clock, Live Bays & Quick Action */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          onClick={toggleTheme}
          className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full"
          aria-label={theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'}
          title={theme === 'dark' ? 'Tryb jasny' : 'Tryb ciemny'}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <button
          onClick={() => setMobileSearchOpen(true)}
          className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full"
          aria-label="Szukaj"
        >
          <Search className="w-5 h-5" />
        </button>

        <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-600 bg-white border border-slate-200/80 px-3 py-2 rounded-full font-mono font-semibold">
          <Clock className="w-3.5 h-3.5 text-brand-600" />
          <span>
            {time.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        <button
          onClick={() => setCurrentView('bays')}
          className="hidden lg:flex items-center gap-1.5 text-xs bg-brand-50 border border-brand-100 px-3 py-2 rounded-full hover:bg-brand-100 transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
          <span className="text-slate-900 font-bold">{occupiedBaysCount}/{bays.length}</span>
          <span className="text-slate-600 font-medium">podnośników</span>
        </button>

        <button
          onClick={() => setIsNewOrderOpen(true)}
          className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white font-bold px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm transition-all active:scale-95"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span className="hidden sm:inline">Nowe Zlecenie</span>
          <span className="sm:hidden">Dodaj</span>
        </button>

        {currentUser && (
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="hidden xl:block text-right">
              <div className="text-xs font-bold text-slate-800 leading-tight">{currentUser.name}</div>
              <div className="text-[10px] uppercase tracking-wider text-brand-600 font-bold">{currentUser.role}</div>
            </div>
            <div
              className="hidden sm:flex w-9 h-9 rounded-full bg-gradient-to-br from-ink-700 to-ink-950 text-white text-xs font-bold items-center justify-center ring-2 ring-white shadow-soft"
              title={currentUser.name}
            >
              {currentUser.name
                .split(/\s+/)
                .map(w => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <button
              onClick={() => void logout()}
              className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
              title="Wyloguj się"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
      {mobileSearchOpen && (
        <div className="md:hidden fixed inset-x-0 top-0 z-50 bg-white/95 backdrop-blur-xl border-b border-slate-200 p-3 flex items-start gap-2 animate-fade-in">
          <div className="flex-1">
            <GlobalSearch autoFocus onNavigate={() => setMobileSearchOpen(false)} />
          </div>
          <button
            onClick={() => setMobileSearchOpen(false)}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-full"
            aria-label="Zamknij wyszukiwanie"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </header>
  );
};
