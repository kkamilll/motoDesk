import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import { FuelType, OrderPriority, VehicleDamage } from '../../types/workshop';
import type { NewOrderPreset } from '../../context/types';
import { useEscapeKey } from '../../hooks';
import { CarDiagram } from '../Inspection/CarDiagram';
import {
  X,
  User,
  Car,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Sparkles
} from 'lucide-react';

export const NewOrderModal: React.FC = () => {
  const { newOrderPreset } = useWorkshop();
  return newOrderPreset ? <NewOrderWizard preset={newOrderPreset} /> : null;
};

const NewOrderWizard: React.FC<{ preset: NewOrderPreset }> = ({ preset }) => {
  const {
    closeNewOrder,
    customers,
    vehicles,
    bays,
    mechanics,
    addCustomer,
    addVehicle,
    addOrder,
    setSelectedOrderId,
    showToast
  } = useWorkshop();
  useEscapeKey(closeNewOrder);

  // 1 = klient i samochód, 2 = usterki i protokół
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);

  // Klient
  const [selectedCustomerId, setSelectedCustomerId] = useState(preset.customerId ?? '');
  const [isAddingNewCustomer, setIsAddingNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustIsCompany, setNewCustIsCompany] = useState(false);
  const [newCustNip, setNewCustNip] = useState('');

  // Pojazd
  const [selectedVehicleId, setSelectedVehicleId] = useState(preset.vehicleId ?? '');
  const [isAddingNewVehicle, setIsAddingNewVehicle] = useState(false);
  const [newVehMake, setNewVehMake] = useState('');
  const [newVehModel, setNewVehModel] = useState('');
  const [newVehYear, setNewVehYear] = useState('');
  const [newVehPlate, setNewVehPlate] = useState('');
  const [newVehVin, setNewVehVin] = useState('');
  const [newVehEngine, setNewVehEngine] = useState('');
  const [newVehFuel, setNewVehFuel] = useState<FuelType>('Benzyna');
  const [newVehColor, setNewVehColor] = useState('');
  const [mileage, setMileage] = useState(() =>
    String(vehicles.find(v => v.id === preset.vehicleId)?.mileage || '')
  );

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

  const selectVehicle = (id: string) => {
    const vehicle = vehicles.find(v => v.id === id);
    setSelectedVehicleId(id);
    setMileage(vehicle?.mileage ? String(vehicle.mileage) : '');
    if (vehicle) setSelectedCustomerId(vehicle.customerId);
  };

  const step1Problem = (): string | null => {
    if (!isAddingNewCustomer && !selectedCustomerId) return 'Wybierz klienta z bazy lub dodaj nowego.';
    if (isAddingNewCustomer && (!newCustName.trim() || !newCustPhone.trim())) {
      return 'Wpisz imię i nazwisko oraz numer telefonu klienta.';
    }
    if (!isAddingNewVehicle && !selectedVehicleId) return 'Wybierz pojazd lub wprowadź nowy.';
    if (isAddingNewVehicle && (!newVehMake.trim() || !newVehModel.trim() || !newVehPlate.trim())) {
      return 'Uzupełnij markę, model i numer rejestracyjny pojazdu.';
    }
    const vin = newVehVin.trim();
    if (isAddingNewVehicle && vin && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(vin)) {
      return 'VIN ma 17 znaków (bez liter I, O, Q). Możesz zostawić to pole puste.';
    }
    return null;
  };

  const handleNextStep = () => {
    const problem = step1Problem();
    if (problem) showToast(problem, 'error');
    else setStep(2);
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      let customerId = selectedCustomerId;
      if (isAddingNewCustomer) {
        const created = await addCustomer({
          name: newCustName.trim(),
          phone: newCustPhone.trim(),
          email: newCustEmail.trim(),
          isCompany: newCustIsCompany,
          companyName: newCustIsCompany ? newCustName.trim() : undefined,
          nip: newCustIsCompany ? newCustNip.trim() : undefined,
          address: ''
        });
        customerId = created.id;
        // Gdyby dalszy krok się nie udał, ponowna próba użyje już założonego klienta
        setSelectedCustomerId(customerId);
        setIsAddingNewCustomer(false);
      }

      const mileageIn = parseInt(mileage, 10) || 0;
      let vehicleId = selectedVehicleId;
      if (isAddingNewVehicle) {
        const created = await addVehicle({
          customerId,
          make: newVehMake.trim(),
          model: newVehModel.trim(),
          year: parseInt(newVehYear, 10) || new Date().getFullYear(),
          vin: newVehVin.trim().toUpperCase(),
          plateNumber: newVehPlate.trim().toUpperCase(),
          mileage: mileageIn,
          engine: newVehEngine.trim(),
          fuelType: newVehFuel,
          color: newVehColor.trim()
        });
        vehicleId = created.id;
        setSelectedVehicleId(vehicleId);
        setIsAddingNewVehicle(false);
      }

      const order = await addOrder({
        customerId,
        vehicleId,
        status: 'nowe',
        priority,
        repairBayId: repairBayId || undefined,
        assignedMechanicId: assignedMechanicId || undefined,
        description: description.trim() || 'Przegląd i diagnostyka pojazdu',
        customerIssues: issuesInput.split('\n').map(s => s.trim()).filter(Boolean),
        laborItems: [],
        partItems: [],
        inspection: {
          fuelLevelPercent: fuelPercent,
          mileageIn,
          hasKey,
          hasRegistrationDoc: hasDoc,
          cleanInterior: true,
          damages,
          notes: ''
        },
        paymentStatus: 'nieoplacone'
      });
      closeNewOrder();
      setSelectedOrderId(order.id);
    } catch {
      // Komunikat pokazał już kontekst; kreator zostaje otwarty z wpisanymi danymi
      setBusy(false);
    }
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
              <h3 className="font-bold text-base text-slate-900">Przyjęcie pojazdu</h3>
              <p className="text-xs text-slate-500">
                Krok {step} z 2: {step === 1 ? 'klient i pojazd' : 'usterki i protokół'}
              </p>
            </div>
          </div>

          <button
            onClick={() => closeNewOrder()}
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
                      const adding = !isAddingNewCustomer;
                      setIsAddingNewCustomer(adding);
                      setSelectedCustomerId('');
                      selectVehicle('');
                      setIsAddingNewVehicle(adding); // nowy klient nie ma jeszcze auta w bazie
                    }}
                    className="text-xs text-brand-600 hover:text-brand-700 font-semibold"
                  >
                    {isAddingNewCustomer ? '← Wybierz z istniejących' : '+ Dodaj nowego klienta'}
                  </button>
                </div>

                {!isAddingNewCustomer ? (
                  <div>
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => {
                        const own = vehicles.filter(v => v.customerId === e.target.value);
                        selectVehicle(own.length === 1 ? own[0].id : '');
                        setSelectedCustomerId(e.target.value);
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
                  {!isAddingNewCustomer && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNewVehicle(!isAddingNewVehicle);
                        setSelectedVehicleId('');
                        setMileage('');
                      }}
                      className="text-xs text-sky-700 hover:text-sky-600 font-semibold"
                    >
                      {isAddingNewVehicle ? '← Wybierz z pojazdów klienta' : '+ Wprowadź nowy pojazd'}
                    </button>
                  )}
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
                        onChange={(e) => selectVehicle(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 focus:border-cyan-400"
                      >
                        <option value="">-- Wybierz pojazd --</option>
                        {(selectedCustomerId ? customerVehicles : vehicles).map(v => (
                          <option key={v.id} value={v.id}>
                            {v.make} {v.model} ({v.plateNumber}) • {v.year} r.{v.engine ? ` • ${v.engine}` : ''}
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
                    Główny powód przyjęcia:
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
                    <option value="pilny">Pilny</option>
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
                      <option key={b.id} value={b.id} disabled={b.status !== 'wolne'}>
                        {b.name}{b.status === 'wolne' ? '' : b.status === 'zajete' ? ' (zajęte)' : ' (konserwacja)'}
                      </option>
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
                  <label className="text-xs text-slate-500 block mb-1" htmlFor="intake-mileage">Przebieg przy przyjęciu (km)</label>
                  <input
                    id="intake-mileage"
                    type="number"
                    min="0"
                    placeholder="np. 185000"
                    value={mileage}
                    onChange={(e) => setMileage(e.target.value)}
                    className="w-full sm:w-48 bg-white border border-slate-300 rounded-xl p-2 text-xs text-slate-900 font-mono"
                  />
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
              className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition-colors shadow-sm"
            >
              <span>Dalej</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleFinish()}
              disabled={busy}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs transition-colors shadow-sm disabled:opacity-60"
            >
              <CheckCircle className="w-4 h-4" />
              <span>{busy ? 'Zapisywanie…' : 'Utwórz zlecenie'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

