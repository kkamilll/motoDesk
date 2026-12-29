import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useWorkshop } from '../../context/WorkshopContext';
import type { InventoryItem } from '../../types/workshop';
import { Field, FormModal, inputClass } from '../Common/Form';

export const PART_CATEGORIES: InventoryItem['category'][] = [
  'Filtry',
  'Oleje i płyny',
  'Układ hamulcowy',
  'Zawieszenie',
  'Silnik',
  'Elektryka',
  'Inne'
];

export const PartModal: React.FC<{ item?: InventoryItem; onClose: () => void }> = ({ item, onClose }) => {
  const { addInventoryItem, updateInventoryItem, deleteInventoryItem } = useWorkshop();
  const [form, setForm] = useState({
    sku: item?.sku ?? '',
    oemNumber: item?.oemNumber ?? '',
    name: item?.name ?? '',
    category: item?.category ?? ('Filtry' as InventoryItem['category']),
    manufacturer: item?.manufacturer ?? '',
    stockQuantity: String(item?.stockQuantity ?? 0),
    minStock: String(item?.minStock ?? 1),
    purchasePrice: item ? String(item.purchasePrice) : '',
    sellPrice: item ? String(item.sellPrice) : '',
    unit: item?.unit ?? 'szt.',
    location: item?.location ?? ''
  });
  const set = (patch: Partial<typeof form>) => setForm(prev => ({ ...prev, ...patch }));

  const save = async () => {
    const { stockQuantity, ...rest } = form;
    const data = {
      ...rest,
      minStock: Number(form.minStock) || 0,
      purchasePrice: Number(form.purchasePrice) || 0,
      sellPrice: Number(form.sellPrice) || 0
    };
    if (!item) await addInventoryItem({ ...data, stockQuantity: Number(stockQuantity) || 0 });
    // Stan wysyłamy tylko po zmianie - inaczej cofnęlibyśmy zużycie zapisane w międzyczasie
    else if (Number(stockQuantity) !== item.stockQuantity) {
      await updateInventoryItem(item.id, { ...data, stockQuantity: Number(stockQuantity) || 0 });
    } else await updateInventoryItem(item.id, data);
  };

  const remove = async () => {
    if (!item || !window.confirm(`Usunąć część „${item.name}” z magazynu?`)) return;
    try {
      await deleteInventoryItem(item.id);
      onClose();
    } catch {
      // komunikat pokazał już kontekst
    }
  };

  const number = (key: 'stockQuantity' | 'minStock' | 'purchasePrice' | 'sellPrice', step = '1') => (
    <input
      type="number"
      min={0}
      step={step}
      required
      value={form[key]}
      onChange={e => set({ [key]: e.target.value })}
      className={`${inputClass} font-mono`}
    />
  );

  return (
    <FormModal
      title={item ? 'Edycja części' : 'Nowa część'}
      submitLabel="Zapisz część"
      onClose={onClose}
      onSubmit={save}
      extraAction={
        item && (
          <button
            type="button"
            onClick={() => void remove()}
            className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 text-sm font-semibold rounded-xl"
          >
            <Trash2 className="w-4 h-4" /> Usuń
          </button>
        )
      }
    >
      <Field label="Nazwa części *">
        <input required autoFocus maxLength={200} placeholder="np. Klocki hamulcowe przód" value={form.name} onChange={e => set({ name: e.target.value })} className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kod SKU *">
          <input required maxLength={60} value={form.sku} onChange={e => set({ sku: e.target.value })} className={`${inputClass} font-mono uppercase`} />
        </Field>
        <Field label="Numer OEM">
          <input maxLength={80} placeholder="np. 03N 115 562" value={form.oemNumber} onChange={e => set({ oemNumber: e.target.value })} className={`${inputClass} font-mono uppercase`} />
        </Field>
        <Field label="Kategoria">
          <select value={form.category} onChange={e => set({ category: e.target.value as InventoryItem['category'] })} className={inputClass}>
            {PART_CATEGORIES.map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Producent">
          <input maxLength={100} placeholder="np. Bosch" value={form.manufacturer} onChange={e => set({ manufacturer: e.target.value })} className={inputClass} />
        </Field>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Ilość">{number('stockQuantity')}</Field>
        <Field label="Stan minimalny">{number('minStock')}</Field>
        <Field label="Jednostka">
          <input required maxLength={20} value={form.unit} onChange={e => set({ unit: e.target.value })} className={inputClass} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cena zakupu (zł)">{number('purchasePrice', '0.01')}</Field>
        <Field label="Cena sprzedaży brutto (zł)">{number('sellPrice', '0.01')}</Field>
      </div>
      <Field label="Miejsce w magazynie">
        <input maxLength={80} placeholder="np. Regał B-03, półka 2" value={form.location} onChange={e => set({ location: e.target.value })} className={inputClass} />
      </Field>
    </FormModal>
  );
};
