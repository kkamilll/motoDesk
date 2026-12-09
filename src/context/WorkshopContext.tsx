import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  Customer,
  Vehicle,
  RepairOrder,
  RepairBay,
  Mechanic,
  InventoryItem,
  OrderStatus,
  WorkshopSettings,
  UserAccount,
  BookingRequest,
  VehicleHistoryEntry,
  ServiceReminder
} from '../types/workshop';
import { DEFAULT_SETTINGS } from '../data/initialData';
import { apiRequest, ApiError } from '../api/client';

export type AppView = 'dashboard' | 'orders' | 'calendar' | 'customers' | 'inventory' | 'bays' | 'reports' | 'settings';

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface WorkshopContextType {
  currentUser: UserAccount | null;
  authLoading: boolean;
  dataLoading: boolean;
  setCurrentUser: (user: UserAccount | null) => void;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;

  orders: RepairOrder[];
  customers: Customer[];
  vehicles: Vehicle[];
  bays: RepairBay[];
  mechanics: Mechanic[];
  inventory: InventoryItem[];
  bookings: BookingRequest[];
  vehicleHistory: VehicleHistoryEntry[];
  reminders: ServiceReminder[];
  settings: WorkshopSettings;
  /** Czy serwer pozwala na reset do danych demo (wyłączone w produkcji). */
  demoResetEnabled: boolean;

  // Navigation & Modals
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  selectedOrderId: string | null;
  setSelectedOrderId: (id: string | null) => void;
  isNewOrderOpen: boolean;
  setIsNewOrderOpen: (open: boolean) => void;
  printingOrderId: string | null;
  setPrintingOrderId: (id: string | null) => void;
  clientReportOrderId: string | null;
  setClientReportOrderId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  /** Klient do pokazania w widoku "Klienci" (np. po wybraniu z wyszukiwarki). */
  focusedCustomerId: string | null;
  setFocusedCustomerId: (id: string | null) => void;

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, type?: ToastMessage['type']) => void;

  // Actions (async, backed by REST API)
  addOrder: (order: Omit<RepairOrder, 'id' | 'orderNumber' | 'trackingCode' | 'createdAt' | 'updatedAt'>) => Promise<RepairOrder>;
  updateOrder: (id: string, updates: Partial<RepairOrder>) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  setOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
  startTimer: (orderId: string) => Promise<void>;
  stopTimer: (orderId: string) => Promise<void>;

  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => Promise<Customer>;
  updateCustomer: (id: string, updates: Partial<Customer>) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;

  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => Promise<Vehicle>;
  updateVehicle: (id: string, updates: Partial<Vehicle>) => Promise<void>;
  deleteVehicle: (id: string) => Promise<void>;

  updateBay: (id: string, updates: Partial<RepairBay>) => Promise<void>;
  addBay: (data: { name: string; type: RepairBay['type'] }) => Promise<RepairBay>;
  deleteBay: (id: string) => Promise<void>;

  addMechanic: (mechanic: Omit<Mechanic, 'id'>) => Promise<Mechanic>;
  updateMechanic: (id: string, updates: Partial<Mechanic>) => Promise<void>;
  deleteMechanic: (id: string) => Promise<void>;

  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => Promise<InventoryItem>;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>) => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;

  updateSettings: (updates: Partial<WorkshopSettings>) => Promise<void>;
  convertBookingToOrder: (bookingId: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  addVehicleHistoryEntry: (
    vehicleId: string,
    entry: {
      date: string;
      mileage: number;
      title: string;
      diagnosis?: string;
      workPerformed: string;
      partsUsed: string;
      recommendations?: string;
      totalCost: number;
    }
  ) => Promise<VehicleHistoryEntry>;
  deleteVehicleHistoryEntry: (vehicleId: string, entryId: string) => Promise<void>;
  addReminder: (data: {
    vehicleId: string;
    orderId?: string;
    title: string;
    dueDate: string;
    dueMileage?: number;
    notes?: string;
  }) => Promise<ServiceReminder>;
  updateReminder: (id: string, updates: Partial<ServiceReminder>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;

  // Lookups
  getCustomer: (id?: string) => Customer | undefined;
  getVehicle: (id?: string) => Vehicle | undefined;
  getMechanic: (id?: string) => Mechanic | undefined;
  getBay: (id?: string) => RepairBay | undefined;

  // Storage Utils
  resetToDemoData: () => Promise<void>;
  exportDataJSON: () => Promise<void>;
  importDataJSON: (jsonStr: string) => Promise<boolean>;
}

const WorkshopContext = createContext<WorkshopContextType | undefined>(undefined);

interface BootstrapPayload {
  orders: RepairOrder[];
  customers: Customer[];
  vehicles: Vehicle[];
  bays: RepairBay[];
  mechanics: Mechanic[];
  inventory: InventoryItem[];
  bookings?: BookingRequest[];
  vehicleHistory?: VehicleHistoryEntry[];
  reminders?: ServiceReminder[];
  settings: WorkshopSettings;
  features?: { demoReset?: boolean };
}

export const WorkshopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const [orders, setOrders] = useState<RepairOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bays, setBays] = useState<RepairBay[]>([]);
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [vehicleHistory, setVehicleHistory] = useState<VehicleHistoryEntry[]>([]);
  const [reminders, setReminders] = useState<ServiceReminder[]>([]);
  const [settings, setSettings] = useState<WorkshopSettings>(DEFAULT_SETTINGS);
  const [demoResetEnabled, setDemoResetEnabled] = useState(false);

  // UI state
  const [currentView, setCurrentView] = useState<AppView>('dashboard');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [isNewOrderOpen, setIsNewOrderOpen] = useState(false);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);
  const [clientReportOrderId, setClientReportOrderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedCustomerId, setFocusedCustomerId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = Date.now();
    setToast({ id, text, type });
    setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, type === 'error' ? 6000 : 3500);
  }, []);

  /**
   * Pokazuje błąd akcji użytkownikowi. Przy wygasłej / unieważnionej sesji (401)
   * wylogowuje lokalnie, zamiast zostawiać panel w stanie "zalogowany, ale nic nie działa".
   */
  const reportError = useCallback(
    (err: unknown, fallback = 'Wystąpił nieoczekiwany błąd.') => {
      if (err instanceof ApiError) {
        if (err.handled) return;
        err.handled = true;
        if (err.status === 401) {
          setCurrentUser(null);
          showToast('Sesja wygasła. Zaloguj się ponownie.', 'error');
          return;
        }
      }
      showToast(err instanceof Error && err.message ? err.message : fallback, 'error');
    },
    [showToast]
  );

  /** Owija akcję: błąd jest pokazywany jako toast i przekazywany dalej (np. by modal się nie zamknął). */
  function guarded<A extends unknown[], R>(fn: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
    return async (...args: A) => {
      try {
        return await fn(...args);
      } catch (err) {
        reportError(err);
        throw err;
      }
    };
  }

  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    setOrders(data.orders);
    setCustomers(data.customers);
    setVehicles(data.vehicles);
    setBays(data.bays);
    setMechanics(data.mechanics);
    setInventory(data.inventory);
    if (Array.isArray(data.bookings)) setBookings(data.bookings);
    if (Array.isArray(data.vehicleHistory)) setVehicleHistory(data.vehicleHistory);
    if (Array.isArray(data.reminders)) setReminders(data.reminders);
    if (data.settings) setSettings(data.settings);
    if (data.features) setDemoResetEnabled(Boolean(data.features.demoReset));
  }, []);

  /** Wstawia kartoteki magazynowe zmienione przez serwer (np. po dodaniu części do zlecenia). */
  const mergeInventory = useCallback((changed?: InventoryItem[]) => {
    if (!changed || changed.length === 0) return;
    const byId = new Map(changed.map(i => [i.id, i]));
    setInventory(prev => prev.map(i => byId.get(i.id) ?? i));
  }, []);

  const refreshData = useCallback(async () => {
    setDataLoading(true);
    try {
      const data = await apiRequest<BootstrapPayload>('/api/bootstrap');
      applyBootstrap(data);
    } catch (err) {
      reportError(err, 'Nie udało się pobrać danych.');
    } finally {
      setDataLoading(false);
    }
  }, [applyBootstrap, reportError]);

  // Check active session on mount
  useEffect(() => {
    let mounted = true;
    apiRequest<{ user: UserAccount }>('/api/auth/me')
      .then((res) => {
        if (mounted) setCurrentUser(res.user);
      })
      .catch(() => {
        if (mounted) setCurrentUser(null);
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Load workshop data once authenticated
  useEffect(() => {
    if (currentUser) {
      void refreshData();
    }
  }, [currentUser, refreshData]);

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setCurrentUser(null);
    setSelectedOrderId(null);
    setPrintingOrderId(null);
    setIsNewOrderOpen(false);
  };

  // Order actions
  const addOrder = async (
    orderData: Omit<RepairOrder, 'id' | 'orderNumber' | 'trackingCode' | 'createdAt' | 'updatedAt'>
  ): Promise<RepairOrder> => {
    const res = await apiRequest<{ order: RepairOrder; bays: RepairBay[]; inventory?: InventoryItem[] }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(orderData)
    });
    setOrders(prev => [res.order, ...prev]);
    setBays(res.bays);
    mergeInventory(res.inventory);
    showToast(`Utworzono zlecenie ${res.order.orderNumber}`);
    return res.order;
  };

  const updateOrder = async (id: string, updates: Partial<RepairOrder>) => {
    const res = await apiRequest<{
      order: RepairOrder;
      bays: RepairBay[];
      historyEntry?: VehicleHistoryEntry;
      vehicle?: Vehicle;
      inventory?: InventoryItem[];
    }>(`/api/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setOrders(prev => prev.map(o => (o.id === id ? res.order : o)));
    setBays(res.bays);
    mergeInventory(res.inventory);
    if (res.historyEntry) {
      const entry = res.historyEntry;
      setVehicleHistory(prev => {
        const exists = prev.some(h => h.id === entry.id);
        return exists ? prev.map(h => (h.id === entry.id ? entry : h)) : [entry, ...prev];
      });
    }
    if (res.vehicle) {
      const updatedVeh = res.vehicle;
      setVehicles(prev => prev.map(v => (v.id === updatedVeh.id ? updatedVeh : v)));
    }
  };

  const deleteOrder = async (id: string) => {
    const res = await apiRequest<{ ok: boolean; bays: RepairBay[]; inventory?: InventoryItem[] }>(`/api/orders/${id}`, {
      method: 'DELETE'
    });
    setOrders(prev => prev.filter(o => o.id !== id));
    setBays(res.bays);
    mergeInventory(res.inventory);
    if (selectedOrderId === id) setSelectedOrderId(null);
    showToast('Zlecenie zostało usunięte.', 'info');
  };

  const setOrderStatus = async (id: string, status: OrderStatus) => {
    const isCompleted = status === 'zakonczone';
    await updateOrder(id, {
      status,
      ...(isCompleted ? { completedDate: new Date().toISOString() } : {})
    });
  };

  const startTimer = async (orderId: string) => {
    const res = await apiRequest<{ order: RepairOrder }>(`/api/orders/${orderId}/timer/start`, { method: 'POST' });
    setOrders(prev => prev.map(o => (o.id === orderId ? res.order : o)));
    showToast('Uruchomiono licznik czasu pracy.', 'info');
  };

  const stopTimer = async (orderId: string) => {
    const res = await apiRequest<{ order: RepairOrder; hours: number }>(`/api/orders/${orderId}/timer/stop`, {
      method: 'POST'
    });
    setOrders(prev => prev.map(o => (o.id === orderId ? res.order : o)));
    showToast(`Dodano ${res.hours.toString().replace('.', ',')} rbh do kosztorysu.`);
  };

  // Customer actions
  const addCustomer = async (customerData: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer> => {
    const created = await apiRequest<Customer>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(customerData)
    });
    setCustomers(prev => [created, ...prev]);
    showToast(`Dodano klienta: ${created.name}`);
    return created;
  };

  const updateCustomer = async (id: string, updates: Partial<Customer>) => {
    const updated = await apiRequest<Customer>(`/api/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setCustomers(prev => prev.map(c => (c.id === id ? updated : c)));
    showToast('Zapisano dane klienta.');
  };

  const deleteCustomer = async (id: string) => {
    await apiRequest(`/api/customers/${id}`, { method: 'DELETE' });
    setCustomers(prev => prev.filter(c => c.id !== id));
    showToast('Usunięto klienta.', 'info');
  };

  // Vehicle actions
  const addVehicle = async (vehicleData: Omit<Vehicle, 'id'>): Promise<Vehicle> => {
    const created = await apiRequest<Vehicle>('/api/vehicles', {
      method: 'POST',
      body: JSON.stringify(vehicleData)
    });
    setVehicles(prev => [created, ...prev]);
    showToast(`Dodano pojazd: ${created.make} ${created.model}`);
    return created;
  };

  const updateVehicle = async (id: string, updates: Partial<Vehicle>) => {
    const updated = await apiRequest<Vehicle>(`/api/vehicles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setVehicles(prev => prev.map(v => (v.id === id ? updated : v)));
    showToast('Zapisano dane pojazdu.');
  };

  const deleteVehicle = async (id: string) => {
    await apiRequest(`/api/vehicles/${id}`, { method: 'DELETE' });
    setVehicles(prev => prev.filter(v => v.id !== id));
    showToast('Usunięto pojazd.', 'info');
  };

  // Bay actions
  const updateBay = async (id: string, updates: Partial<RepairBay>) => {
    const updated = await apiRequest<RepairBay>(`/api/bays/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setBays(prev => prev.map(b => (b.id === id ? updated : b)));
  };

  const addBay = async (data: { name: string; type: RepairBay['type'] }): Promise<RepairBay> => {
    const created = await apiRequest<RepairBay>('/api/bays', { method: 'POST', body: JSON.stringify(data) });
    setBays(prev => [...prev, created]);
    showToast(`Dodano stanowisko: ${created.name}`);
    return created;
  };

  const deleteBay = async (id: string) => {
    await apiRequest(`/api/bays/${id}`, { method: 'DELETE' });
    setBays(prev => prev.filter(b => b.id !== id));
    showToast('Usunięto stanowisko.', 'info');
  };

  // Mechanic actions
  const addMechanic = async (mechanicData: Omit<Mechanic, 'id'>): Promise<Mechanic> => {
    const created = await apiRequest<Mechanic>('/api/mechanics', {
      method: 'POST',
      body: JSON.stringify(mechanicData)
    });
    setMechanics(prev => [...prev, created]);
    showToast(`Dodano mechanika: ${created.name}`);
    return created;
  };

  const updateMechanic = async (id: string, updates: Partial<Mechanic>) => {
    const updated = await apiRequest<Mechanic>(`/api/mechanics/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setMechanics(prev => prev.map(m => (m.id === id ? updated : m)));
    showToast('Zapisano dane mechanika.');
  };

  const deleteMechanic = async (id: string) => {
    await apiRequest(`/api/mechanics/${id}`, { method: 'DELETE' });
    setMechanics(prev => prev.filter(m => m.id !== id));
    showToast('Usunięto mechanika.', 'info');
  };

  // Inventory actions
  const addInventoryItem = async (itemData: Omit<InventoryItem, 'id'>): Promise<InventoryItem> => {
    const created = await apiRequest<InventoryItem>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(itemData)
    });
    setInventory(prev => [created, ...prev]);
    showToast(`Dodano część: ${created.name}`);
    return created;
  };

  const updateInventoryItem = async (id: string, updates: Partial<InventoryItem>) => {
    const updated = await apiRequest<InventoryItem>(`/api/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setInventory(prev => prev.map(i => (i.id === id ? updated : i)));
    showToast('Zaktualizowano kartotekę części.');
  };

  const adjustStock = async (id: string, delta: number) => {
    const updated = await apiRequest<InventoryItem>(`/api/inventory/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta })
    });
    setInventory(prev => prev.map(i => (i.id === id ? updated : i)));
  };

  // Settings
  const updateSettings = async (updates: Partial<WorkshopSettings>) => {
    const updated = await apiRequest<WorkshopSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
    setSettings(updated);
    showToast('Zapisano ustawienia warsztatu.');
  };

  // Online Bookings
  const convertBookingToOrder = async (bookingId: string) => {
    const res = await apiRequest<{
      customer: Customer;
      vehicle: Vehicle;
      order: RepairOrder;
      booking: BookingRequest;
    }>(`/api/bookings/${bookingId}/convert`, { method: 'POST' });
    setCustomers(prev => [res.customer, ...prev]);
    setVehicles(prev => [res.vehicle, ...prev]);
    setOrders(prev => [res.order, ...prev]);
    setBookings(prev => prev.map(b => (b.id === bookingId ? res.booking : b)));
    setSelectedOrderId(res.order.id);
    showToast(`Przyjęto rezerwację jako zlecenie ${res.order.orderNumber}`);
  };

  const deleteBooking = async (bookingId: string) => {
    await apiRequest(`/api/bookings/${bookingId}`, { method: 'DELETE' });
    setBookings(prev => prev.filter(b => b.id !== bookingId));
    showToast('Usunięto zgłoszenie rezerwacji.', 'info');
  };

  const addVehicleHistoryEntry = async (
    vehicleId: string,
    entryData: {
      date: string;
      mileage: number;
      title: string;
      diagnosis?: string;
      workPerformed: string;
      partsUsed: string;
      recommendations?: string;
      totalCost: number;
    }
  ): Promise<VehicleHistoryEntry> => {
    const res = await apiRequest<{ entry: VehicleHistoryEntry; vehicle: Vehicle }>(
      `/api/vehicles/${vehicleId}/history`,
      {
        method: 'POST',
        body: JSON.stringify(entryData)
      }
    );
    setVehicleHistory(prev => [res.entry, ...prev]);
    setVehicles(prev => prev.map(v => (v.id === res.vehicle.id ? res.vehicle : v)));
    showToast('Zapisano wpis w książce serwisowej pojazdu.');
    return res.entry;
  };

  const deleteVehicleHistoryEntry = async (vehicleId: string, entryId: string) => {
    await apiRequest(`/api/vehicles/${vehicleId}/history/${entryId}`, { method: 'DELETE' });
    setVehicleHistory(prev => prev.filter(h => h.id !== entryId));
    showToast('Usunięto wpis z historii pojazdu.', 'info');
  };

  const addReminder = async (data: {
    vehicleId: string;
    orderId?: string;
    title: string;
    dueDate: string;
    dueMileage?: number;
    notes?: string;
  }): Promise<ServiceReminder> => {
    const created = await apiRequest<ServiceReminder>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    setReminders(prev => [...prev, created].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
    showToast('Dodano przypomnienie serwisowe.');
    return created;
  };

  const updateReminder = async (id: string, updates: Partial<ServiceReminder>) => {
    const updated = await apiRequest<ServiceReminder>(`/api/reminders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    setReminders(prev => prev.map(r => (r.id === id ? updated : r)));
  };

  const deleteReminder = async (id: string) => {
    await apiRequest(`/api/reminders/${id}`, { method: 'DELETE' });
    setReminders(prev => prev.filter(r => r.id !== id));
    showToast('Usunięto przypomnienie.', 'info');
  };

  // Lookups
  const getCustomer = (id?: string) => customers.find(c => c.id === id);
  const getVehicle = (id?: string) => vehicles.find(v => v.id === id);
  const getMechanic = (id?: string) => mechanics.find(m => m.id === id);
  const getBay = (id?: string) => bays.find(b => b.id === id);

  // Storage Utilities
  const resetToDemoData = async () => {
    if (
      !window.confirm(
        'Czy na pewno chcesz przywrócić fabryczne dane demonstracyjne w bazie danych? Wszystkie bieżące zlecenia zostaną zastąpione.'
      )
    ) {
      return;
    }
    try {
      const data = await apiRequest<BootstrapPayload>('/api/reset-demo', { method: 'POST' });
      applyBootstrap(data);
      showToast('Przywrócono dane demonstracyjne.', 'info');
    } catch (err) {
      reportError(err, 'Błąd resetowania bazy.');
    }
  };

  const exportDataJSON = async () => {
    try {
      const data = await apiRequest<Record<string, unknown>>('/api/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `warsztat_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Wyeksportowano kopię zapasową JSON.');
    } catch (err) {
      reportError(err, 'Błąd eksportu.');
    }
  };

  const importDataJSON = async (jsonStr: string): Promise<boolean> => {
    try {
      const parsed = JSON.parse(jsonStr);
      const data = await apiRequest<BootstrapPayload>('/api/import', {
        method: 'POST',
        body: JSON.stringify(parsed)
      });
      applyBootstrap(data);
      showToast('Kopia zapasowa została pomyślnie zaimportowana!');
      return true;
    } catch (err) {
      reportError(
        err instanceof SyntaxError ? new Error('Wybrany plik nie jest poprawną kopią zapasową JSON.') : err,
        'Błąd importu pliku JSON.'
      );
      return false;
    }
  };

  return (
    <WorkshopContext.Provider
      value={{
        currentUser,
        authLoading,
        dataLoading,
        setCurrentUser,
        logout,
        refreshData,
        orders,
        customers,
        vehicles,
        bays,
        mechanics,
        inventory,
        bookings,
        vehicleHistory,
        reminders,
        settings,
        demoResetEnabled,
        currentView,
        setCurrentView,
        selectedOrderId,
        setSelectedOrderId,
        isNewOrderOpen,
        setIsNewOrderOpen,
        printingOrderId,
        setPrintingOrderId,
        clientReportOrderId,
        setClientReportOrderId,
        searchQuery,
        setSearchQuery,
        focusedCustomerId,
        setFocusedCustomerId,
        toast,
        showToast,
        addOrder: guarded(addOrder),
        updateOrder: guarded(updateOrder),
        deleteOrder: guarded(deleteOrder),
        setOrderStatus: guarded(setOrderStatus),
        startTimer: guarded(startTimer),
        stopTimer: guarded(stopTimer),
        addCustomer: guarded(addCustomer),
        updateCustomer: guarded(updateCustomer),
        deleteCustomer: guarded(deleteCustomer),
        addVehicle: guarded(addVehicle),
        updateVehicle: guarded(updateVehicle),
        deleteVehicle: guarded(deleteVehicle),
        updateBay: guarded(updateBay),
        addBay: guarded(addBay),
        deleteBay: guarded(deleteBay),
        addMechanic: guarded(addMechanic),
        updateMechanic: guarded(updateMechanic),
        deleteMechanic: guarded(deleteMechanic),
        addInventoryItem: guarded(addInventoryItem),
        updateInventoryItem: guarded(updateInventoryItem),
        adjustStock: guarded(adjustStock),
        updateSettings: guarded(updateSettings),
        convertBookingToOrder: guarded(convertBookingToOrder),
        deleteBooking: guarded(deleteBooking),
        addVehicleHistoryEntry: guarded(addVehicleHistoryEntry),
        deleteVehicleHistoryEntry: guarded(deleteVehicleHistoryEntry),
        addReminder: guarded(addReminder),
        updateReminder: guarded(updateReminder),
        deleteReminder: guarded(deleteReminder),
        getCustomer,
        getVehicle,
        getMechanic,
        getBay,
        resetToDemoData,
        exportDataJSON,
        importDataJSON
      }}
    >
      {children}
    </WorkshopContext.Provider>
  );
};

export const useWorkshop = () => {
  const context = useContext(WorkshopContext);
  if (!context) {
    throw new Error('useWorkshop must be used within a WorkshopProvider');
  }
  return context;
};
