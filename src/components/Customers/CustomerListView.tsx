import React, { useEffect, useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import type { Customer, Vehicle } from '../../types/workshop';
import { LicensePlate } from '../Common/LicensePlate';
import { PageHeader } from '../Common/PageHeader';
import { CustomerModal } from './CustomerModal';
import { ServiceBookModal } from './ServiceBookModal';
import { VehicleModal } from './VehicleModal';
import { formatCurrency, pluralize } from '../../utils/formatters';
import {
  User,
  Car,
  Phone,
  Mail,
  Building,
  Plus,
  Search,
  History,
  Edit2,
  Trash2
} from 'lucide-react';

export const CustomerListView: React.FC = () => {
  const {
    customers,
    vehicles,
    orders,
    vehicleHistory,
    deleteCustomer,
    deleteVehicle,
    openNewOrder,
    focusedCustomerId,
    setFocusedCustomerId,
    canManage,
    isAdmin
  } = useWorkshop();

  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(customers[0]?.id || null);
  const [historyVehicleId, setHistoryVehicleId] = useState<string | null>(null);
  const [customerModal, setCustomerModal] = useState<Customer | 'new' | null>(null);
  const [vehicleModal, setVehicleModal] = useState<Vehicle | 'new' | null>(null);

  // Filter customers
  const filteredCustomers = customers.filter(c => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const matchName = c.name.toLowerCase().includes(q);
    const matchPhone = c.phone.includes(q);
    const matchNip = c.nip?.toLowerCase().includes(q);
    // Also match if any of customer's vehicles match plate/vin/model
    const custVehs = vehicles.filter(v => v.customerId === c.id);
    const matchVeh = custVehs.some(v =>
      v.plateNumber.toLowerCase().includes(q) ||
      v.vin.toLowerCase().includes(q) ||
      `${v.make} ${v.model}`.toLowerCase().includes(q)
    );
    return matchName || matchPhone || matchNip || matchVeh;
  });

  useEffect(() => {
    if (focusedCustomerId) {
      setSelectedCustomerId(focusedCustomerId);
      setFocusedCustomerId(null);
    }
  }, [focusedCustomerId, setFocusedCustomerId]);

  const activeCustomer = customers.find(c => c.id === selectedCustomerId) || customers[0];

  const handleDeleteCustomer = async (id: string, name: string) => {
    if (!window.confirm(`Usunąć klienta ${name}? Operacji nie można cofnąć.`)) return;
    try {
      await deleteCustomer(id);
      setSelectedCustomerId(null);
    } catch {
      // błąd pokazany jako toast
    }
  };

  const handleDeleteVehicle = async (id: string, label: string) => {
    if (!window.confirm(`Usunąć pojazd ${label}? Operacji nie można cofnąć.`)) return;
    try {
      await deleteVehicle(id);
    } catch {
      // błąd pokazany jako toast
    }
  };
  const activeCustomerVehicles = vehicles.filter(v => v.customerId === activeCustomer?.id);

  const historyVehicle = vehicles.find(v => v.id === historyVehicleId);

  return (
    <div className="space-y-4">
      <PageHeader title="Klienci" subtitle={`${pluralize(customers.length, 'klient', 'klientów', 'klientów')}, ${pluralize(vehicles.length, 'pojazd', 'pojazdy', 'pojazdów')}`} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 p-3.5 rounded-2xl shadow-sm">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Szukaj klienta, NIP, telefonu, tablicy..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 pl-10 pr-3 py-2 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-brand-500"
          />
        </div>

        {canManage && (
          <button
            onClick={() => setCustomerModal('new')}
            className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-colors shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Dodaj klienta</span>
          </button>
        )}
      </div>

      {/* Lista klientów i karta wybranego klienta */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: List of Customers */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-3 flex flex-col max-h-[340px] lg:max-h-none lg:h-[calc(100vh-220px)] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-2 py-1 mb-2 text-xs font-semibold text-slate-500 border-b border-slate-200">
            <span>Baza klientów ({filteredCustomers.length})</span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredCustomers.map(c => {
              const isSelected = activeCustomer?.id === c.id;
              const custVehCount = vehicles.filter(v => v.customerId === c.id).length;

              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCustomerId(c.id)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-orange-50/60 border-brand-500 shadow-md'
                      : 'bg-slate-50 border-slate-200 hover:bg-orange-50/60 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900 truncate">{c.name}</span>
                    {c.isCompany && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                        Firma
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                    <Phone className="w-3 h-3 text-brand-500" />
                    <span>{c.phone}</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-200">
                    <span className="flex items-center gap-1">
                      <Car className="w-3 h-3" /> {pluralize(custVehCount, 'pojazd', 'pojazdy', 'pojazdów')}
                    </span>
                    <span>od {c.createdAt.slice(0, 10)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Customer Card & Fleet */}
        <div className="lg:col-span-8 space-y-4">
          {activeCustomer ? (
            <div className="space-y-4">
              {/* Customer Profile Banner */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-500 text-xl font-black">
                      {activeCustomer.isCompany ? <Building className="w-7 h-7" /> : <User className="w-7 h-7" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-bold text-slate-900">{activeCustomer.name}</h2>
                        {activeCustomer.isCompany && (
                          <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                            Klient Biznesowy
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-brand-600" /> {activeCustomer.phone}
                        </span>
                        {activeCustomer.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-slate-500" /> {activeCustomer.email}
                          </span>
                        )}
                        {activeCustomer.nip && (
                          <span className="font-mono text-slate-700">NIP: {activeCustomer.nip}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                    {canManage && (
                      <>
                        <button
                          onClick={() => setCustomerModal(activeCustomer)}
                          className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all whitespace-nowrap"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-brand-600" />
                          <span>Edytuj</span>
                        </button>
                        <button
                          onClick={() => setVehicleModal('new')}
                          className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl transition-all whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Dodaj pojazd</span>
                        </button>
                      </>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => void handleDeleteCustomer(activeCustomer.id, activeCustomer.name)}
                        className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 text-xs font-bold rounded-xl transition-all"
                        title="Usuń klienta"
                        aria-label="Usuń klienta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="sm:hidden">Usuń klienta</span>
                      </button>
                    )}
                  </div>
                </div>

                {activeCustomer.address && (
                  <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-200">
                    Adres: <span className="text-slate-700">{activeCustomer.address}</span>
                  </p>
                )}
                {activeCustomer.notes && (
                  <p className="text-xs text-amber-800 mt-1 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                    Notatka doradcy: {activeCustomer.notes}
                  </p>
                )}
              </div>

              {/* Customer Vehicles Fleet */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <Car className="w-4 h-4 text-sky-600" />
                    Pojazdy klienta ({activeCustomerVehicles.length}):
                  </h3>
                </div>

                {activeCustomerVehicles.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                    Ten klient nie ma jeszcze zarejestrowanego żadnego pojazdu.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeCustomerVehicles.map(veh => {
                      const vehOrders = orders.filter(o => o.vehicleId === veh.id);
                      const vehHist = vehicleHistory.filter(h => h.vehicleId === veh.id);
                      const totalEntries = Math.max(vehHist.length, vehOrders.length);
                      const totalSpent = vehHist.length > 0
                        ? vehHist.reduce((sum, h) => sum + h.totalCost, 0)
                        : vehOrders.reduce((sum, o) => sum + o.grandTotal, 0);

                      return (
                        <div
                          key={veh.id}
                          className="bg-slate-50 border border-slate-200 hover:border-cyan-500/50 rounded-2xl p-4 transition-all space-y-3 flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <LicensePlate plateNumber={veh.plateNumber} size="md" />
                              <div className="flex items-center gap-1">
                                {canManage && (
                                  <button
                                    onClick={() => setVehicleModal(veh)}
                                    className="p-1.5 text-slate-500 hover:text-slate-700 rounded hover:bg-slate-100"
                                    title="Edytuj dane pojazdu"
                                    aria-label="Edytuj dane pojazdu"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {isAdmin && (
                                  <button
                                    onClick={() => void handleDeleteVehicle(veh.id, veh.plateNumber)}
                                    className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50"
                                    title="Usuń pojazd"
                                    aria-label="Usuń pojazd"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <h4 className="font-extrabold text-base text-slate-900">
                              {veh.make} {veh.model}
                            </h4>
                            <p className="text-xs text-slate-500">
                              {[`${veh.year} r.`, veh.engine, veh.fuelType].filter(Boolean).join(' • ')}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                              VIN: {veh.vin || '—'}
                            </p>
                            <p className="text-xs text-slate-700 mt-1 font-mono">
                              Ostatni przebieg: <strong>{veh.mileage.toLocaleString('pl-PL')} km</strong>
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[11px] text-slate-500 block">Historia napraw:</span>
                              <button
                                onClick={() => setHistoryVehicleId(veh.id)}
                                className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1 mt-0.5"
                              >
                                <History className="w-3.5 h-3.5" />
                                <span>Książka serwisowa ({totalEntries} • {formatCurrency(totalSpent)})</span>
                              </button>
                            </div>

                            {canManage && (
                              <button
                                onClick={() => openNewOrder({ customerId: veh.customerId, vehicleId: veh.id })}
                                className="px-3 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-100 rounded-xl text-xs font-bold transition-colors"
                              >
                                Przyjmij auto
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-20 text-slate-500 bg-white border border-slate-200 rounded-2xl">
              Wybierz klienta z listy po lewej stronie, aby wyświetlić szczegóły i pojazdy.
            </div>
          )}
        </div>
      </div>

      {historyVehicle && <ServiceBookModal vehicle={historyVehicle} onClose={() => setHistoryVehicleId(null)} />}
      {customerModal && (
        <CustomerModal
          customer={customerModal === 'new' ? undefined : customerModal}
          onClose={() => setCustomerModal(null)}
          onSaved={setSelectedCustomerId}
        />
      )}
      {vehicleModal && activeCustomer && (
        <VehicleModal
          customerId={activeCustomer.id}
          vehicle={vehicleModal === 'new' ? undefined : vehicleModal}
          onClose={() => setVehicleModal(null)}
        />
      )}
    </div>
  );
};
