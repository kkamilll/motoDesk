import React, { useEffect, useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { Customer, Vehicle } from '../../types/workshop';
import { LicensePlate } from '../Common/LicensePlate';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  User,
  Car,
  Phone,
  Mail,
  Building,
  Plus,
  Search,
  Wrench,
  Clock,
  History,
  ChevronRight,
  Edit2,
  Trash2,
  X,
  FileText
} from 'lucide-react';

export const CustomerListView: React.FC = () => {
  const {
    customers,
    vehicles,
    orders,
    vehicleHistory,
    addVehicleHistoryEntry,
    deleteVehicleHistoryEntry,
    currentUser,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    setSelectedOrderId,
    setIsNewOrderOpen
  } = useWorkshop();

  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(customers[0]?.id || null);
  const [historyVehicleId, setHistoryVehicleId] = useState<string | null>(null);
  const [isAddingHistory, setIsAddingHistory] = useState(false);
  const [histDate, setHistDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [histMileage, setHistMileage] = useState('');
  const [histTitle, setHistTitle] = useState('');
  const [histWork, setHistWork] = useState('');
  const [histParts, setHistParts] = useState('');
  const [histRecs, setHistRecs] = useState('');
  const [histCost, setHistCost] = useState('');

  // Modal states for new/edit
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [isVehicleModalOpen, setIsVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);

  // Form states - Customer
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custIsCompany, setCustIsCompany] = useState(false);
  const [custNip, setCustNip] = useState('');
  const [custNotes, setCustNotes] = useState('');

  // Form states - Vehicle
  const [vehMake, setVehMake] = useState('Volkswagen');
  const [vehModel, setVehModel] = useState('');
  const [vehYear, setVehYear] = useState('2019');
  const [vehPlate, setVehPlate] = useState('');
  const [vehVin, setVehVin] = useState('');
  const [vehMileage, setVehMileage] = useState('150000');
  const [vehEngine, setVehEngine] = useState('2.0 TDI (150 KM)');
  const [vehFuel, setVehFuel] = useState<any>('Diesel');
  const [vehColor, setVehColor] = useState('Czarny');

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

  const { focusedCustomerId, setFocusedCustomerId } = useWorkshop();
  useEffect(() => {
    if (focusedCustomerId) {
      setSelectedCustomerId(focusedCustomerId);
      setFocusedCustomerId(null);
    }
  }, [focusedCustomerId, setFocusedCustomerId]);

  const activeCustomer = customers.find(c => c.id === selectedCustomerId) || customers[0];
  const isAdmin = currentUser?.role === 'admin';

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

  // Vehicle service history
  const historyVehicle = vehicles.find(v => v.id === historyVehicleId);
  const vehicleOrders = orders.filter(o => o.vehicleId === historyVehicleId);
  const vehiclePermanentHistory = vehicleHistory.filter(h => h.vehicleId === historyVehicleId);

  const handleSaveManualHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyVehicle || !histTitle.trim() || !histWork.trim()) return;
    await addVehicleHistoryEntry(historyVehicle.id, {
      date: histDate,
      mileage: parseInt(histMileage) || historyVehicle.mileage,
      title: histTitle.trim(),
      workPerformed: histWork.trim(),
      partsUsed: histParts.trim(),
      recommendations: histRecs.trim() || undefined,
      totalCost: parseFloat(histCost) || 0
    });
    setHistTitle('');
    setHistWork('');
    setHistParts('');
    setHistRecs('');
    setHistCost('');
    setIsAddingHistory(false);
  };

  // Open Edit Customer Modal
  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCustName(c.name);
    setCustPhone(c.phone);
    setCustEmail(c.email);
    setCustAddress(c.address);
    setCustIsCompany(c.isCompany);
    setCustNip(c.nip || '');
    setCustNotes(c.notes || '');
    setIsCustomerModalOpen(true);
  };

  const openNewCustomer = () => {
    setEditingCustomer(null);
    setCustName('');
    setCustPhone('+48 ');
    setCustEmail('');
    setCustAddress('');
    setCustIsCompany(false);
    setCustNip('');
    setCustNotes('');
    setIsCustomerModalOpen(true);
  };

  const saveCustomer = async () => {
    if (!custName.trim() || !custPhone.trim()) {
      alert('Wpisz imię i nazwisko oraz telefon.');
      return;
    }

    if (editingCustomer) {
      await updateCustomer(editingCustomer.id, {
        name: custName.trim(),
        phone: custPhone.trim(),
        email: custEmail.trim(),
        address: custAddress.trim(),
        isCompany: custIsCompany,
        companyName: custIsCompany ? custName.trim() : undefined,
        nip: custIsCompany ? custNip.trim() : undefined,
        notes: custNotes.trim()
      });
    } else {
      const created = await addCustomer({
        name: custName.trim(),
        phone: custPhone.trim(),
        email: custEmail.trim(),
        address: custAddress.trim(),
        isCompany: custIsCompany,
        companyName: custIsCompany ? custName.trim() : undefined,
        nip: custIsCompany ? custNip.trim() : undefined,
        notes: custNotes.trim()
      });
      setSelectedCustomerId(created.id);
    }
    setIsCustomerModalOpen(false);
  };

  // Open Edit Vehicle Modal
  const openEditVehicle = (v: Vehicle) => {
    setEditingVehicle(v);
    setVehMake(v.make);
    setVehModel(v.model);
    setVehYear(v.year.toString());
    setVehPlate(v.plateNumber);
    setVehVin(v.vin);
    setVehMileage(v.mileage.toString());
    setVehEngine(v.engine);
    setVehFuel(v.fuelType);
    setVehColor(v.color);
    setIsVehicleModalOpen(true);
  };

  const openNewVehicle = (customerId: string) => {
    setEditingVehicle(null);
    setVehMake('');
    setVehModel('');
    setVehYear('2020');
    setVehPlate('');
    setVehVin('');
    setVehMileage('100000');
    setVehEngine('');
    setVehFuel('Benzyna');
    setVehColor('Srebrny');
    setIsVehicleModalOpen(true);
  };

  const saveVehicle = async () => {
    if (!vehMake.trim() || !vehModel.trim() || !vehPlate.trim()) {
      alert('Uzupełnij markę, model i numer rejestracyjny.');
      return;
    }

    if (editingVehicle) {
      updateVehicle(editingVehicle.id, {
        make: vehMake.trim(),
        model: vehModel.trim(),
        year: parseInt(vehYear) || 2020,
        plateNumber: vehPlate.trim().toUpperCase(),
        vin: vehVin.trim().toUpperCase(),
        mileage: parseInt(vehMileage) || 0,
        engine: vehEngine.trim(),
        fuelType: vehFuel,
        color: vehColor.trim()
      });
    } else if (activeCustomer) {
      addVehicle({
        customerId: activeCustomer.id,
        make: vehMake.trim(),
        model: vehModel.trim(),
        year: parseInt(vehYear) || 2020,
        plateNumber: vehPlate.trim().toUpperCase(),
        vin: vehVin.trim().toUpperCase() || `VIN${Date.now()}`,
        mileage: parseInt(vehMileage) || 0,
        engine: vehEngine.trim(),
        fuelType: vehFuel,
        color: vehColor.trim()
      });
    }
    setIsVehicleModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Top action header */}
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

        <button
          onClick={openNewCustomer}
          className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-all shadow-sm active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Dodaj Klienta</span>
        </button>
      </div>

      {/* 2-Column Layout: Customer List (Left) + Customer Details & Fleet (Right) */}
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
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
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
                      <Car className="w-3 h-3" /> {custVehCount} {custVehCount === 1 ? 'pojazd' : 'pojazdy'}
                    </span>
                    <span>W bazie od: {c.createdAt}</span>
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
                    <button
                      onClick={() => openEditCustomer(activeCustomer)}
                      className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-all whitespace-nowrap"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-brand-600" />
                      <span>Edytuj</span>
                    </button>
                    <button
                      onClick={() => openNewVehicle(activeCustomer.id)}
                      className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl transition-all whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Dodaj pojazd</span>
                    </button>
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
                                <button
                                  onClick={() => openEditVehicle(veh)}
                                  className="p-1.5 text-slate-500 hover:text-slate-700 rounded hover:bg-slate-100"
                                  title="Edytuj dane pojazdu"
                                  aria-label="Edytuj dane pojazdu"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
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
                              {veh.year} r. • {veh.engine} • {veh.fuelType}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                              VIN: {veh.vin}
                            </p>
                            <p className="text-xs text-slate-700 mt-1 font-mono">
                              Ostatni przebieg: <strong>{veh.mileage.toLocaleString('pl-PL')} km</strong>
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] text-slate-500 block">Historia napraw:</span>
                              <button
                                onClick={() => {
                                  setHistoryVehicleId(veh.id);
                                  setHistMileage(String(veh.mileage));
                                  setIsAddingHistory(false);
                                }}
                                className="text-xs font-bold text-sky-700 hover:text-sky-900 flex items-center gap-1 mt-0.5"
                              >
                                <History className="w-3.5 h-3.5" />
                                <span>Książka serwisowa ({totalEntries} • {formatCurrency(totalSpent)})</span>
                              </button>
                            </div>

                            <button
                              onClick={() => setIsNewOrderOpen(true)}
                              className="px-3 py-1.5 bg-brand-500/10 hover:bg-brand-500 text-brand-600 hover:text-slate-950 border border-brand-500/30 rounded-xl text-xs font-bold transition-all"
                            >
                              + Przyjmij auto
                            </button>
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

      {/* SERVICE HISTORY MODAL (PERMANENT ELECTRONIC SERVICE BOOK) */}
      {historyVehicleId && historyVehicle && (
        <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white border-0 sm:border border-slate-200 rounded-none sm:rounded-3xl w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <LicensePlate plateNumber={historyVehicle.plateNumber} size="md" />
                <div className="min-w-0">
                  <h3 className="font-black text-base text-white truncate">
                    Książka Serwisowa: {historyVehicle.make} {historyVehicle.model} ({historyVehicle.year})
                  </h3>
                  <p className="text-xs text-slate-300 font-mono truncate">
                    VIN: {historyVehicle.vin || '—'} • Przebieg: {historyVehicle.mileage.toLocaleString('pl-PL')} km
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setIsAddingHistory(!isAddingHistory)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-xl transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingHistory ? 'Ukryj formularz' : 'Dodaj wpis archiwalny'}</span>
                </button>
                <button
                  onClick={() => setHistoryVehicleId(null)}
                  className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-5 overflow-y-auto space-y-5 bg-[#F8FAFC]">
              {/* Manual Archival Entry Form */}
              {isAddingHistory && (
                <form
                  onSubmit={handleSaveManualHistory}
                  className="bg-white border-2 border-brand-200 rounded-2xl p-4 space-y-3 shadow-sm text-xs"
                >
                  <div className="font-extrabold text-sm text-slate-900">
                    Nowy wpis w stałej historii pojazdu
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Data serwisu *</label>
                      <input
                        type="date"
                        required
                        value={histDate}
                        onChange={(e) => setHistDate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Przebieg (km) *</label>
                      <input
                        type="number"
                        required
                        value={histMileage}
                        onChange={(e) => setHistMileage(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Koszt brutto (zł)</label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={histCost}
                        onChange={(e) => setHistCost(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Tytuł / rodzaj prac *</label>
                    <input
                      type="text"
                      required
                      placeholder="np. Wymiana rozrządu z pompą wody, przegląd okresowy"
                      value={histTitle}
                      onChange={(e) => setHistTitle(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Szczegółowy opis co zostało zrobione *</label>
                    <textarea
                      rows={2}
                      required
                      placeholder="Co dokładnie wymieniono, sprawdzono i wyregulowano..."
                      value={histWork}
                      onChange={(e) => setHistWork(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Użyte części (oddzielone przecinkiem)</label>
                      <input
                        type="text"
                        placeholder="np. Olej Motul 5W30, Filtr MANN, Klocki ATE"
                        value={histParts}
                        onChange={(e) => setHistParts(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Zalecenia na przyszłość</label>
                      <input
                        type="text"
                        placeholder="np. Następny olej przy 215 000 km"
                        value={histRecs}
                        onChange={(e) => setHistRecs(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAddingHistory(false)}
                      className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                    >
                      Anuluj
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl"
                    >
                      Zapisz wpis w historii
                    </button>
                  </div>
                </form>
              )}

              {/* Active / In-progress orders note */}
              {vehicleOrders.some(o => o.status !== 'gotowe' && o.status !== 'zakonczone') && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
                    Bieżące zlecenia w toku:
                  </div>
                  {vehicleOrders
                    .filter(o => o.status !== 'gotowe' && o.status !== 'zakonczone')
                    .map(o => (
                      <div
                        key={o.id}
                        onClick={() => {
                          setHistoryVehicleId(null);
                          setSelectedOrderId(o.id);
                        }}
                        className="p-3.5 bg-orange-50 border border-orange-200 hover:border-brand-400 rounded-2xl cursor-pointer flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-brand-700 mr-2">{o.orderNumber}</span>
                          <span className="font-bold text-slate-900">{o.description}</span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 shrink-0">{formatCurrency(o.grandTotal)}</span>
                      </div>
                    ))}
                </div>
              )}

              {/* Permanent Service Book Timeline */}
              <div className="space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Zapisana historia serwisowa ({vehiclePermanentHistory.length}) — archiwizowana automatycznie po naprawie
                </div>

                {vehiclePermanentHistory.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-xs text-slate-500">
                    Brak zapisanych wpisów archiwalnych. Zlecenia ze statusem „Gotowe” lub „Zakończone” zapisują się tu automatycznie.
                  </div>
                ) : (
                  vehiclePermanentHistory.map(entry => (
                    <div
                      key={entry.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-extrabold text-xs bg-slate-900 text-white px-2.5 py-1 rounded-lg">
                            {entry.date}
                          </span>
                          <span className="font-mono font-bold text-xs bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-1 rounded-lg">
                            {entry.mileage.toLocaleString('pl-PL')} km
                          </span>
                          {entry.orderNumber && (
                            <span className="font-mono text-xs font-bold text-brand-600">
                              {entry.orderNumber}
                            </span>
                          )}
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {entry.source === 'zlecenie' ? 'Ze zlecenia' : 'Wpis ręczny'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm text-slate-900">
                            {formatCurrency(entry.totalCost)}
                          </span>
                          {currentUser?.role === 'admin' && (
                            <button
                              onClick={() => void deleteVehicleHistoryEntry(historyVehicle.id, entry.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              title="Usuń wpis z historii"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <h4 className="font-extrabold text-sm text-slate-900">{entry.title}</h4>

                      <p className="text-xs text-slate-700 leading-relaxed bg-emerald-50/50 border border-emerald-100 rounded-xl p-3">
                        <strong className="text-emerald-800">Wykonane prace: </strong>
                        {entry.workPerformed}
                      </p>

                      {entry.partsUsed.length > 0 && (
                        <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                          <strong className="text-slate-800">Wymienione części: </strong>
                          {entry.partsUsed.join(', ')}
                        </div>
                      )}

                      {entry.recommendations && (
                        <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                          <strong>Zalecenia: </strong>
                          {entry.recommendations}
                        </div>
                      )}

                      {entry.mechanicName && (
                        <div className="text-[11px] text-slate-400">
                          Wykonawca: <strong className="text-slate-600">{entry.mechanicName}</strong>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Historia jest zapisywana trwale w bazie danych — pozostaje nawet po usunięciu starego zlecenia z tablicy.
              </span>
              <button
                onClick={() => setHistoryVehicleId(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-xs font-bold rounded-xl text-white"
              >
                Zamknij
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER CREATE/EDIT MODAL */}
      {isCustomerModalOpen && (
        <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/55 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingCustomer ? 'Edytuj dane klienta' : 'Nowy Klient'}
              </h3>
              <button onClick={() => setIsCustomerModalOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-500 block mb-1">Imię i nazwisko / Pełna nazwa *</label>
                <input
                  type="text"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Telefon kontaktowy *</label>
                  <input
                    type="text"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">E-mail</label>
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Adres zamieszkania / siedziby</label>
                <input
                  type="text"
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                />
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={custIsCompany}
                    onChange={(e) => setCustIsCompany(e.target.checked)}
                    className="accent-brand-500"
                  />
                  <span>Klient firmowy (NIP)</span>
                </label>
                {custIsCompany && (
                  <input
                    type="text"
                    placeholder="Numer NIP (10 cyfr)"
                    value={custNip}
                    onChange={(e) => setCustNip(e.target.value)}
                    className="flex-1 bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900 font-mono"
                  />
                )}
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Wewnętrzne notatki o kliencie</label>
                <textarea
                  rows={2}
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={saveCustomer}
                className="px-5 py-2 bg-brand-500 hover:bg-brand-400 text-white text-xs font-bold rounded-xl"
              >
                Zapisz Klienta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VEHICLE CREATE/EDIT MODAL */}
      {isVehicleModalOpen && (
        <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/55 backdrop-blur-sm">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingVehicle ? 'Edycja pojazdu' : 'Dodaj nowy pojazd do kartoteki'}
              </h3>
              <button onClick={() => setIsVehicleModalOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Marka *</label>
                  <input
                    type="text"
                    placeholder="np. Toyota"
                    value={vehMake}
                    onChange={(e) => setVehMake(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Model *</label>
                  <input
                    type="text"
                    placeholder="np. Corolla"
                    value={vehModel}
                    onChange={(e) => setVehModel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Nr Rejestracyjny *</label>
                  <input
                    type="text"
                    placeholder="np. WI 9876A"
                    value={vehPlate}
                    onChange={(e) => setVehPlate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 uppercase font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Rok produkcji</label>
                  <input
                    type="number"
                    value={vehYear}
                    onChange={(e) => setVehYear(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-500 block mb-1">Numer VIN (17 znaków)</label>
                <input
                  type="text"
                  placeholder="WAUZZZ..."
                  value={vehVin}
                  onChange={(e) => setVehVin(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 uppercase font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Przebieg aktualny (km)</label>
                  <input
                    type="number"
                    value={vehMileage}
                    onChange={(e) => setVehMileage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Rodzaj paliwa</label>
                  <select
                    value={vehFuel}
                    onChange={(e) => setVehFuel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  >
                    <option value="Benzyna">Benzyna</option>
                    <option value="Diesel">Diesel</option>
                    <option value="LPG">LPG</option>
                    <option value="Hybryda">Hybryda</option>
                    <option value="Elektryczny">Elektryczny</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 block mb-1">Silnik / Moc</label>
                  <input
                    type="text"
                    placeholder="np. 2.0 TDI (150 KM)"
                    value={vehEngine}
                    onChange={(e) => setVehEngine(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Kolor lakieru</label>
                  <input
                    type="text"
                    placeholder="np. Szary Metalik"
                    value={vehColor}
                    onChange={(e) => setVehColor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsVehicleModalOpen(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={saveVehicle}
                className="px-5 py-2 bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-bold rounded-xl"
              >
                Zapisz Pojazd
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

