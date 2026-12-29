import React, { useState } from 'react';
import { useWorkshop } from '../../context/WorkshopContext';
import type { Customer } from '../../types/workshop';
import { Field, FormModal, inputClass } from '../Common/Form';

interface CustomerModalProps {
  /** Edytowany klient; brak = nowy. */
  customer?: Customer;
  onClose: () => void;
  onSaved: (id: string) => void;
}

export const CustomerModal: React.FC<CustomerModalProps> = ({ customer, onClose, onSaved }) => {
  const { addCustomer, updateCustomer } = useWorkshop();
  const [form, setForm] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '+48 ',
    email: customer?.email ?? '',
    address: customer?.address ?? '',
    isCompany: customer?.isCompany ?? false,
    nip: customer?.nip ?? '',
    notes: customer?.notes ?? ''
  });
  const set = (patch: Partial<typeof form>) => setForm(prev => ({ ...prev, ...patch }));

  const save = async () => {
    const data = { ...form, companyName: form.isCompany ? customer?.companyName || form.name : undefined };
    if (customer) {
      await updateCustomer(customer.id, data);
      onSaved(customer.id);
    } else {
      onSaved((await addCustomer(data)).id);
    }
  };

  return (
    <FormModal title={customer ? 'Edycja klienta' : 'Nowy klient'} submitLabel="Zapisz klienta" onClose={onClose} onSubmit={save}>
      <Field label="Imię i nazwisko / nazwa firmy *">
        <input required autoFocus maxLength={140} value={form.name} onChange={e => set({ name: e.target.value })} className={inputClass} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Telefon *">
          <input required type="tel" minLength={6} maxLength={40} value={form.phone} onChange={e => set({ phone: e.target.value })} className={inputClass} />
        </Field>
        <Field label="E-mail">
          <input type="email" maxLength={160} value={form.email} onChange={e => set({ email: e.target.value })} className={inputClass} />
        </Field>
      </div>
      <Field label="Adres">
        <input maxLength={240} value={form.address} onChange={e => set({ address: e.target.value })} className={inputClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 min-h-[42px]">
        <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
          <input type="checkbox" checked={form.isCompany} onChange={e => set({ isCompany: e.target.checked })} className="accent-brand-600" />
          Klient firmowy
        </label>
        {form.isCompany && (
          <input
            aria-label="NIP"
            placeholder="NIP"
            maxLength={30}
            value={form.nip}
            onChange={e => set({ nip: e.target.value })}
            className={`${inputClass} !w-auto flex-1 font-mono`}
          />
        )}
      </div>
      <Field label="Notatki (widoczne tylko dla pracowników)">
        <textarea rows={2} maxLength={1000} value={form.notes} onChange={e => set({ notes: e.target.value })} className={inputClass} />
      </Field>
    </FormModal>
  );
};
