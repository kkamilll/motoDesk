import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { Customer, Vehicle, FuelType, OrderPriority, VehicleDamage } from '../../types/workshop';
import { CarDiagram } from '../Inspection/CarDiagram';
import { LicensePlate } from '../Common/LicensePlate';
import {
  X,
  User,
  Car,
  FileText,
  Plus,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Wrench,
  Fuel,
  Sparkles
} from 'lucide-react';

export const NewOrderModal: React.FC = () => {
  const {
    isNewOrderOpen,
    setIsNewOrderOpen,
    customers,
    vehicles,
    bays,
    mechanics,
    addCustomer,
    addVehicle,
    addOrder,
    setSelectedOrderId
  } = useWorkshop();

  if (!isNewOrderOpen) return null;

  // Wizard Step: 1 = Client & Car, 2 = Issues & Protocol
  const [step, setStep] = useState<1 | 2>(1);

  // Customer state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [isAddingNewCustomer, setIsAddingNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustIsCompany, setNewCustIsCompany] = useState(false);
  const [newCustNip, setNewCustNip] = useState('');

  // Vehicle state
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [isAddingNewVehicle, setIsAddingNewVehicle] = useState(false);
  const [newVehMake, setNewVehMake] = useState('Volkswagen');
  const [newVehModel, setNewVehModel] = useState('');
  const [newVehYear, setNewVehYear] = useState('2019');
  const [newVehPlate, setNewVehPlate] = useState('');
  const [newVehVin, setNewVehVin] = useState('');
  const [newVehMileage, setNewVehMileage] = useState('150000');
  const [newVehEngine, setNewVehEngine] = useState('2.0 TDI (150 KM)');
  const [newVehFuel, setNewVehFuel] = useState<FuelType>('Diesel');
  const [newVehColor, setNewVehColor] = useState('Czarny');

  // Order Details
  const [description, setDescription] = useState('');
  const [issuesInput, setIssuesInput] = useState('');
  const [priority, setPriority] = useState<OrderPriority>('normalny');
  const [assignedMechanicId, setAssignedMechanicId] = useState('');
  const [repairBayId, setRepairBayId] = useState('');
  const [fuelPercent, setFuelPercent] = useState(50);
  const [hasKey, setHasKey] = useState(true);
  const [hasDoc, setHasDoc] = useState(true);
  const [damages, setDamages] = useState<VehicleDamage[]>([]);

  // Filter vehicles for selected customer
  const customerVehicles = vehicles.filter(v => v.customerId === selectedCustomerId);

  const handleNextStep = () => {
    // Validate Step 1
    if (!selectedCustomerId && !isAddingNewCustomer) {
      alert('Wybierz istniejącego klienta lub dodaj nowego.');
      return;
    }
    if (isAddingNewCustomer && (!newCustName.trim() || !newCustPhone.trim())) {
      alert('Wpisz imię i nazwisko oraz numer telefonu klienta.');
      return;
    }
    if (!selectedVehicleId && !isAddingNewVehicle) {
      alert('Wybierz pojazd lub dodaj nowy dla tego klienta.');
      return;
    }
    if (isAddingNewVehicle && (!newVehMake.trim() || !newVehModel.trim() || !newVehPlate.trim())) {
      alert('Uzupełnij markę, model i numer rejestracyjny pojazdu.');
      return;
    }

    setStep(2);
  };

  const handleFinish = async () => {
    let finalCustomerId = selectedCustomerId;

    // 1. Create customer if needed
    if (isAddingNewCustomer) {
      const createdCustomer = await addCustomer({
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
        email: newCustEmail.trim(),
        isCompany: newCustIsCompany,
        companyName: newCustIsCompany ? newCustName.trim() : undefined,
        nip: newCustIsCompany ? newCustNip.trim() : undefined,
        address: 'Brak podanego adresu'
      });
      finalCustomerId = createdCustomer.id;
    }

    // 2. Create vehicle if needed
    let finalVehicleId = selectedVehicleId;
    if (isAddingNewVehicle) {
      const createdVehicle = await addVehicle({
        customerId: finalCustomerId,
        make: newVehMake.trim(),
        model: newVehModel.trim(),
        year: parseInt(newVehYear) || 2020,
        vin: newVehVin.trim().toUpperCase() || `VF1${Date.now().toString().slice(-14)}`,
        plateNumber: newVehPlate.trim().toUpperCase(),
        mileage: parseInt(newVehMileage) || 100000,
        engine: newVehEngine.trim(),
        fuelType: newVehFuel,
        color: newVehColor.trim()
      });
      finalVehicleId = createdVehicle.id;
    }

    // 3. Parse customer issues
    const issuesArray = issuesInput
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    // 4. Create repair order
    const createdOrder = await addOrder({
      customerId: finalCustomerId,
      vehicleId: finalVehicleId,
      status: 'nowe',
      priority,
      repairBayId: repairBayId || undefined,
      assignedMechanicId: assignedMechanicId || undefined,
      description: description.trim() || 'Przegląd i diagnostyka pojazdu',
      customerIssues: issuesArray.length > 0 ? issuesArray : ['Standardowy przegląd serwisowy'],
      laborItems: [],
      partItems: [],
      inspection: {
        fuelLevelPercent: fuelPercent,
        mileageIn: parseInt(newVehMileage) || 120000,
        hasKey,
        hasRegistrationDoc: hasDoc,
        cleanInterior: true,
        damages,
        notes: ''
      },
      paymentStatus: 'nieoplacone',
      totalLabor: 0,
      totalParts: 0,
      grandTotal: 0
    });

    setIsNewOrderOpen(false);
    setSelectedOrderId(createdOrder.id);
  };

  return (
    <div className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white border-0 sm:border border-slate-200 rounded-none sm:rounded-3xl w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-500">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">Kreator Przyjęcia Pojazdu na Warsztat</h3>
              <p className="text-xs text-slate-500">
                Krok {step} z 2: {step === 1 ? 'Wybór Klienta i Pojazdu' : 'Zgłoszone Usterki i Protokół'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsNewOrderOpen(false)}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Steps indicator */}
        <div className="grid grid-cols-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold">
          <div className={`p-3 text-center border-b-2 transition-all ${step === 1 ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500'}`}>
            1. Klient i Samochód
          </div>
          <div className={`p-3 text-center border-b-2 transition-all ${step === 2 ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500'}`}>
            2. Zakres Naprawy & Inspekcja Karoserii
          </div>
        </div>

        {/* Body content */}
        <div className="flex-1 p-5 overflow-y-auto space-y-6">
          {step === 1 && (
            <div className="space-y-6">
              {/* SECTION: CLIENT */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <User className="w-4 h-4 text-brand-500" />
                    Właściciel / Zgłaszający:
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingNewCustomer(!isAddingNewCustomer);
                      setSelectedCustomerId('');
                    }}
                    className="text-xs text-brand-600 hover:text-brand-300 font-semibold"
                  >
                    {isAddingNewCustomer ? '← Wybierz z istniejących' : '+ Dodaj nowego klienta'}
                  </button>
                </div>

                {!isAddingNewCustomer ? (
                  <div>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => {
                        setSelectedCustomerId(e.target.value);
                        setSelectedVehicleId('');
                      }}
                      className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:border-brand-500"
                    >
                      <option value="">-- Wybierz klienta z bazy --</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone}) {c.isCompany ? `[Firma ${c.nip ? `NIP: ${c.nip}` : ''}]` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Imię i nazwisko / Nazwa firmy *</label>
                      <input
                        type="text"
                        placeholder="np. Piotr Nowak"
                        value={newCustName}
                        onChange={(e) => setNewCustName(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Telefon kontaktowy *</label>
                      <input
                        type="text"
                        placeholder="+48 600 000 000"
                        value={newCustPhone}
                        onChange={(e) => setNewCustPhone(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Adres e-mail</label>
                      <input
                        type="email"
                        placeholder="klient@email.pl"
                        value={newCustEmail}
                        onChange={(e) => setNewCustEmail(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                    <div className="flex items-center gap-4 pt-4">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newCustIsCompany}
                          onChange={(e) => setNewCustIsCompany(e.target.checked)}
                          className="accent-brand-500"
                        />
                        <span>Firma / NIP</span>
                      </label>
                      {newCustIsCompany && (
                        <input
                          type="text"
                          placeholder="NIP np. 5252819034"
                          value={newCustNip}
                          onChange={(e) => setNewCustNip(e.target.value)}
                          className="flex-1 bg-white border border-slate-300 rounded-xl p-1.5 text-xs text-slate-900"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION: VEHICLE */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                    <Car className="w-4 h-4 text-sky-600" />
                    Pojazd do naprawy:
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingNewVehicle(!isAddingNewVehicle);
                      setSelectedVehicleId('');
                    }}
                    className="text-xs text-sky-600 hover:text-cyan-300 font-semibold"
                  >
                    {isAddingNewVehicle ? '← Wybierz z pojazdów klienta' : '+ Wprowadź nowy pojazd'}
                  </button>
                </div>

                {!isAddingNewVehicle ? (
                  <div>
                    {selectedCustomerId && customerVehicles.length === 0 ? (
                      <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
                        Ten klient nie ma jeszcze przypisanego żadnego auta. Kliknij "+ Wprowadź nowy pojazd" powyżej.
                      </div>
                    ) : (
                      <select
                        value={selectedVehicleId}
                        onChange={(e) => setSelectedVehicleId(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:border-cyan-400"
                      >
                        <option value="">-- Wybierz pojazd --</option>
                        {(selectedCustomerId ? customerVehicles : vehicles).map(v => (
                          <option key={v.id} value={v.id}>
                            {v.make} {v.model} ({v.plateNumber}) • {v.year} r. • {v.engine}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Marka *</label>
                      <input
                        type="text"
                        placeholder="np. Toyota, BMW, Audi"
                        value={newVehMake}
                        onChange={(e) => setNewVehMake(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Model *</label>
                      <input
                        type="text"
                        placeholder="np. Corolla, Seria 3, A4"
                        value={newVehModel}
                        onChange={(e) => setNewVehModel(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Nr Rejestracyjny *</label>
                      <input
                        type="text"
                        placeholder="np. WI 12345"
                        value={newVehPlate}
                        onChange={(e) => setNewVehPlate(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 uppercase font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Numer VIN (17 znaków)</label>
                      <input
                        type="text"
                        placeholder="WAUZZZ..."
                        value={newVehVin}
                        onChange={(e) => setNewVehVin(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 uppercase font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Przebieg (km)</label>
                      <input
                        type="number"
                        placeholder="np. 185000"
                        value={newVehMileage}
                        onChange={(e) => setNewVehMileage(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Rok produkcji</label>
                      <input
                        type="number"
                        placeholder="np. 2018"
                        value={newVehYear}
                        onChange={(e) => setNewVehYear(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Silnik / Wersja</label>
                      <input
                        type="text"
                        placeholder="np. 2.0 TDI (190 KM)"
                        value={newVehEngine}
                        onChange={(e) => setNewVehEngine(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Rodzaj paliwa</label>
                      <select
                        value={newVehFuel}
                        onChange={(e) => setNewVehFuel(e.target.value as FuelType)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      >
                        <option value="Benzyna">Benzyna</option>
                        <option value="Diesel">Diesel</option>
                        <option value="LPG">LPG</option>
                        <option value="Hybryda">Hybryda</option>
                        <option value="Elektryczny">Elektryczny</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block mb-1">Kolor nadwozia</label>
                      <input
                        type="text"
                        placeholder="np. Czarny Metalik"
                        value={newVehColor}
                        onChange={(e) => setNewVehColor(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              {/* Order symptoms & Description */}
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Główny powód przyjęcia / Tytuł zlecenia *:
                  </label>
                  <input
                    type="text"
                    placeholder="np. Przegląd okresowy, wymiana oleju i filtrów, stuki w zawieszeniu przednim"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Szczegółowe objawy zgłoszone przez klienta (każda linijka to jeden punkt):
                  </label>
                  <textarea
                    rows={3}
                    placeholder="np.:
Stukanie przy skręcie w lewo
Piszczenie hamulców rano
Komunikat błędu silnika"
                    value={issuesInput}
                    onChange={(e) => setIssuesInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 focus:border-brand-500 font-mono"
                  />
                </div>
              </div>

              {/* Priority, Mechanic, Bay */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Priorytet zlecenia</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as OrderPriority)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900"
                  >
                    <option value="normalny">Normalny</option>
                    <option value="wysoki">Wysoki</option>
                    <option value="pilny">Pilny 🔥</option>
                    <option value="niski">Niski</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Przypisany Mechanik</label>
                  <select
                    value={assignedMechanicId}
                    onChange={(e) => setAssignedMechanicId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900"
                  >
                    <option value="">-- Do wyznaczenia później --</option>
                    {mechanics.map(m => (
                      <option key={m.id} value={m.id}>{m.name} ({m.specialization})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Stanowisko naprawcze</label>
                  <select
                    value={repairBayId}
                    onChange={(e) => setRepairBayId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900"
                  >
                    <option value="">-- Przypisz później --</option>
                    {bays.map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.status})</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Vehicle Inspection on Intake */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-800">
                    Protokół Stanu Pojazdu przy Przyjęciu:
                  </h4>
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="checkbox"
                        checked={hasKey}
                        onChange={(e) => setHasKey(e.target.checked)}
                        className="accent-brand-500"
                      />
                      <span>Klucz</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="checkbox"
                        checked={hasDoc}
                        onChange={(e) => setHasDoc(e.target.checked)}
                        className="accent-brand-500"
                      />
                      <span>Dowód rej.</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-500 block mb-1">
                    Poziom paliwa w baku: <span className="text-brand-600 font-bold">{fuelPercent}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="10"
                    value={fuelPercent}
                    onChange={(e) => setFuelPercent(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-700 block mb-2">
                    Zaznacz istniejące rysy, wgniecenia lub uszkodzenia:
                  </span>
                  <CarDiagram damages={damages} onChange={setDamages} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          {step === 1 ? (
            <div></div>
          ) : (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Wstecz (Klient / Pojazd)</span>
            </button>
          )}

          {step === 1 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="flex items-center gap-2 bg-brand-500 hover:bg-brand-400 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition-all shadow-md active:scale-95"
            >
              <span>Dalej do Usterki i Inspekcji</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold px-6 py-2.5 rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Zatwierdź i Utwórz Zlecenie</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

