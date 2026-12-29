import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import type { FuelType, Vehicle } from '../../types/workshop';
import { Field, FormModal, inputClass } from '../Common/Form';

const FUEL_TYPES: FuelType[] = ['Benzyna', 'Diesel', 'LPG', 'Hybryda', 'Elektryczny'];

interface VehicleModalProps {
  customerId: string;
  /** Edytowany pojazd; brak = nowy. */
  vehicle?: Vehicle;
  onClose: () => void;
}

export const VehicleModal: React.FC<VehicleModalProps> = ({ customerId, vehicle, onClose }) => {
  const { addVehicle, updateVehicle } = useWorkshop();
  const [form, setForm] = useState({
    make: vehicle?.make ?? '',
    model: vehicle?.model ?? '',
    plateNumber: vehicle?.plateNumber ?? '',
    year: vehicle ? String(vehicle.year) : '',
    vin: vehicle?.vin ?? '',
    mileage: vehicle ? String(vehicle.mileage) : '',
    fuelType: vehicle?.fuelType ?? ('Benzyna' as FuelType),
    engine: vehicle?.engine ?? '',
    color: vehicle?.color ?? ''
  });
  const set = (patch: Partial<typeof form>) => setForm(prev => ({ ...prev, ...patch }));

  const save = async () => {
    const data = { ...form, year: Number(form.year), mileage: Number(form.mileage) || 0 };
    if (vehicle) await updateVehicle(vehicle.id, data);
    else await addVehicle({ ...data, customerId });
  };

  return (
    <FormModal title={vehicle ? 'Edycja pojazdu' : 'Nowy pojazd'} submitLabel="Zapisz pojazd" onClose={onClose} onSubmit={save}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marka *">
          <input required autoFocus maxLength={80} placeholder="np. Toyota" value={form.make} onChange={e => set({ make: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Model *">
          <input required maxLength={80} placeholder="np. Corolla" value={form.model} onChange={e => set({ model: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Nr rejestracyjny *">
          <input required maxLength={24} placeholder="np. WI 9876A" value={form.plateNumber} onChange={e => set({ plateNumber: e.target.value })} className={`${inputClass} uppercase font-mono font-bold`} />
        </Field>
        <Field label="Rok produkcji *">
          <input required type="number" min={1950} max={new Date().getFullYear() + 1} placeholder="np. 2018" value={form.year} onChange={e => set({ year: e.target.value })} className={`${inputClass} font-mono`} />
        </Field>
      </div>
      <Field label="VIN (17 znaków)">
        {/* Stary, niestandardowy numer można zostawić bez zmian przy edycji innych danych */}
        <input
          pattern={form.vin === vehicle?.vin ? undefined : '[A-HJ-NPR-Za-hj-npr-z0-9]{17}'}
          title="17 znaków, bez liter I, O i Q"
          value={form.vin}
          onChange={e => set({ vin: e.target.value })}
          className={`${inputClass} uppercase font-mono`}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Przebieg (km)">
          <input type="number" min={0} value={form.mileage} onChange={e => set({ mileage: e.target.value })} className={`${inputClass} font-mono`} />
        </Field>
        <Field label="Paliwo">
          <select value={form.fuelType} onChange={e => set({ fuelType: e.target.value as FuelType })} className={inputClass}>
            {FUEL_TYPES.map(f => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </Field>
        <Field label="Silnik">
          <input maxLength={100} placeholder="np. 2.0 TDI (150 KM)" value={form.engine} onChange={e => set({ engine: e.target.value })} className={inputClass} />
        </Field>
        <Field label="Kolor">
          <input maxLength={60} value={form.color} onChange={e => set({ color: e.target.value })} className={inputClass} />
        </Field>
      </div>
    </FormModal>
  );
};
