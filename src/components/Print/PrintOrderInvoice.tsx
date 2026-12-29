import React from 'react';
import { trackingUrl } from '../../paths';
import { useWorkshop } from '../../context/WorkshopContext';
import { useEscapeKey } from '../../hooks';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { LicensePlate } from '../Common/LicensePlate';
import { Printer, X } from 'lucide-react';

export const PrintOrderInvoice: React.FC = () => {
  const { printingOrderId, setPrintingOrderId, orders, getCustomer, getVehicle, getMechanic, settings } = useWorkshop();

  useEscapeKey(() => setPrintingOrderId(null), printingOrderId !== null);

  if (!printingOrderId) return null;
  const order = orders.find(o => o.id === printingOrderId);
  if (!order) return null;

  const customer = getCustomer(order.customerId);
  const vehicle = getVehicle(order.vehicleId);
  const mechanic = getMechanic(order.assignedMechanicId);

  const vatMultiplier = 1 + settings.vatRate / 100;
  const netTotal = order.grandTotal / vatMultiplier;
  const vatTotal = order.grandTotal - netTotal;
  const statusUrl = trackingUrl(order.trackingCode);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-start overflow-y-auto p-4 sm:p-8 animate-fade-in">
      {/* Top action toolbar (Hidden when printing) */}
      <div className="no-print w-full max-w-4xl bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-6 flex items-center justify-between shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm text-slate-200">Podgląd wydruku A4: {order.orderNumber}</span>
          <span className="text-xs text-slate-400">(Wydruk gotowy do podpisu klienta)</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-brand-500 hover:bg-brand-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md active:scale-95"
          >
            <Printer className="w-4 h-4" />
            <span>Drukuj / Zapisz jako PDF</span>
          </button>
          <button
            onClick={() => setPrintingOrderId(null)}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* A4 Document Paper (White background, high contrast for real laser/inkjet printing) */}
      <div className="keep-light print-page w-full max-w-4xl bg-white text-slate-900 p-8 sm:p-12 rounded-2xl shadow-2xl font-sans text-xs border border-slate-200 print:border-none print:shadow-none print:p-0 print:m-0 print:max-w-none">
        {/* Header with Workshop Brand & Document Number */}
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black tracking-tight text-slate-950 uppercase">
                {settings.workshopName}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1 font-medium">
              {settings.subtitle}
            </p>
            <p className="text-[11px] text-slate-600">
              {settings.address} • Tel: {settings.phone}
            </p>
            <p className="text-[11px] text-slate-600">
              NIP: {settings.nip} • REGON: {settings.regon} • e-mail: {settings.email}
            </p>
            {settings.bankAccount && (
              <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                Konto: {settings.bankAccount}
              </p>
            )}
          </div>

          <div className="text-right">
            <span className="inline-block bg-slate-900 text-white font-mono font-bold text-sm px-3 py-1 rounded">
              ZLECENIE SERWISOWE
            </span>
            <div className="font-mono font-black text-lg text-slate-950 mt-1">
              {order.orderNumber}
            </div>
            <p className="text-[11px] text-slate-600">
              Data wystawienia: <strong>{formatDate(order.createdAt)}</strong>
            </p>
            <p className="text-[11px] text-slate-600">
              Doradca serwisowy: <strong>{mechanic?.name || 'Mistrz Serwisu'}</strong>
            </p>
            <p className="text-[10px] text-slate-700 mt-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded inline-block font-mono">
              Status online: <strong>{order.trackingCode}</strong> ({statusUrl})
            </p>
          </div>
        </div>

        {/* Customer & Vehicle Info Grid */}
        <div className="grid grid-cols-2 gap-6 p-4 bg-slate-50 border border-slate-200 rounded-xl mb-6">
          {/* Customer */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Zleceniodawca / Klient
            </span>
            <div className="font-bold text-sm text-slate-950">{customer?.name}</div>
            {customer?.isCompany && customer.nip && (
              <div className="text-[11px] text-slate-700">NIP: {customer.nip}</div>
            )}
            <div className="text-[11px] text-slate-700">Adres: {customer?.address || '-'}</div>
            <div className="text-[11px] text-slate-700">Tel: {customer?.phone || '-'}</div>
            <div className="text-[11px] text-slate-700">E-mail: {customer?.email || '-'}</div>
          </div>

          {/* Vehicle */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Dane Pojazdu
            </span>
            <div className="font-bold text-sm text-slate-950">
              {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Pojazd zastępczy / Nieznany'}
            </div>
            <div className="flex items-center gap-2 mt-1 mb-1">
              {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
            </div>
            <div className="text-[11px] text-slate-700 font-mono">
              VIN: <strong>{vehicle?.vin}</strong>
            </div>
            <div className="text-[11px] text-slate-700">
              Rocznik / Silnik: {vehicle?.year} r.{vehicle?.engine ? ` • ${vehicle.engine}` : ''} ({vehicle?.fuelType})
            </div>
            <div className="text-[11px] text-slate-700">
              Stan licznika przy przyjęciu: <strong>{order.inspection.mileageIn.toLocaleString('pl-PL')} km</strong>
            </div>
          </div>
        </div>

        {/* Symptoms / Stated Issues */}
        <div className="mb-6">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Opis zlecenia i zgłoszone objawy:
          </span>
          <p className="text-xs text-slate-800 font-medium mb-2 p-2.5 bg-slate-100 rounded-lg border border-slate-200">
            {order.description}
          </p>

          {order.customerIssues.length > 0 && (
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-700 pl-2">
              {order.customerIssues.map((issue, idx) => (
                <li key={idx}>{issue}</li>
              ))}
            </ul>
          )}

          {order.diagnosis && (
            <div className="mt-3 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-0.5">
                Diagnoza warsztatowa:
              </span>
              <p className="text-[11px] text-slate-800">{order.diagnosis}</p>
            </div>
          )}

          {order.workPerformed && (
            <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block mb-0.5">
                Szczegółowy opis wykonanych prac:
              </span>
              <p className="text-[11px] text-slate-900">{order.workPerformed}</p>
            </div>
          )}

          {order.recommendations && (
            <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 block mb-0.5">
                Zalecenia po naprawie:
              </span>
              <p className="text-[11px] text-amber-950">{order.recommendations}</p>
            </div>
          )}
        </div>

        {/* Cost estimate table (Labor + Parts) */}
        <div className="mb-6">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Zestawienie prac serwisowych i materiałów:
          </span>

          <table className="w-full text-left border-collapse border border-slate-200 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 text-[10px] uppercase font-bold">
                <th className="p-2 border-r border-slate-200">Lp.</th>
                <th className="p-2 border-r border-slate-200">Wyszczególnienie (Usługa / Część)</th>
                <th className="p-2 text-center border-r border-slate-200">Ilość</th>
                <th className="p-2 text-center border-r border-slate-200">J.m.</th>
                <th className="p-2 text-right border-r border-slate-200">Cena jedn. brutto</th>
                <th className="p-2 text-right">Wartość brutto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {/* Labor lines */}
              {order.laborItems.map((l, i) => (
                <tr key={l.id}>
                  <td className="p-2 border-r border-slate-200 text-slate-500">{i + 1}</td>
                  <td className="p-2 border-r border-slate-200 font-medium">
                    [USŁUGA] {l.description}
                  </td>
                  <td className="p-2 text-center border-r border-slate-200 font-mono">{l.hours}</td>
                  <td className="p-2 text-center border-r border-slate-200 text-slate-500">rbh</td>
                  <td className="p-2 text-right border-r border-slate-200 font-mono">{formatCurrency(l.ratePerHour)}</td>
                  <td className="p-2 text-right font-mono font-semibold">{formatCurrency(l.total)}</td>
                </tr>
              ))}

              {/* Parts lines */}
              {order.partItems.map((p, i) => (
                <tr key={p.id}>
                  <td className="p-2 border-r border-slate-200 text-slate-500">{order.laborItems.length + i + 1}</td>
                  <td className="p-2 border-r border-slate-200 font-medium">
                    [CZĘŚĆ] {p.name}
                  </td>
                  <td className="p-2 text-center border-r border-slate-200 font-mono">{p.quantity}</td>
                  <td className="p-2 text-center border-r border-slate-200 text-slate-500">szt.</td>
                  <td className="p-2 text-right border-r border-slate-200 font-mono">{formatCurrency(p.unitPrice)}</td>
                  <td className="p-2 text-right font-mono font-semibold">{formatCurrency(p.total)}</td>
                </tr>
              ))}

              {order.laborItems.length === 0 && order.partItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-500 italic">
                    Koszty w trakcie weryfikacji warsztatowej.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Financial Summary Box */}
        <div className="flex justify-between items-start mb-6">
          <div className="text-[10px] text-slate-600 max-w-sm">
            <p>Forma płatności: <strong>{order.paymentMethod || 'Karta / Gotówka'}</strong></p>
            <p>Status płatności: <strong>{order.paymentStatus === 'oplacone' ? 'OPŁACONE CAŁKOWICIE' : 'OCZEKUJE NA PŁATNOŚĆ'}</strong></p>
            <p>Poziom paliwa w pojeździe: <strong>{order.inspection.fuelLevelPercent}%</strong></p>
          </div>

          <div className="w-72 bg-slate-100 p-4 rounded-xl border border-slate-200 text-right space-y-1">
            <div className="flex justify-between text-slate-600 text-[11px]">
              <span>Suma netto (robocizna + części):</span>
              <span className="font-mono font-semibold">{formatCurrency(netTotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600 text-[11px]">
              <span>Podatek VAT (23%):</span>
              <span className="font-mono font-semibold">{formatCurrency(vatTotal)}</span>
            </div>
            <div className="flex justify-between text-slate-950 font-bold text-sm pt-2 border-t border-slate-300">
              <span>DO ZAPŁATY BRUTTO:</span>
              <span className="font-mono text-base text-orange-600">{formatCurrency(order.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* Inspection protocol damages list */}
        {order.inspection.damages.length > 0 && (
          <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-lg text-[10px] text-amber-900">
            <strong>Protokół przyjęcia - odnotowane uszkodzenia powłoki lakierniczej / karoserii:</strong>
            <ul className="list-disc list-inside mt-1 space-y-0.5">
              {order.inspection.damages.map((dmg, idx) => (
                <li key={dmg.id}>
                  Punkt {idx + 1} ({dmg.type.toUpperCase()}): {dmg.notes}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Legal Terms & Signatures */}
        <div className="pt-4 border-t border-slate-300 text-[9px] text-slate-500 space-y-2">
          <p>
            1. Zleceniodawca upoważnia serwis {settings.workshopName} do przeprowadzenia niezbędnych jazd próbnych oraz diagnozy pojazdu.<br />
            2. Klient oświadcza, że w pojeździe nie pozostawiono przedmiotów wartościowych ani dokumentów niebędących wyposażeniem fabrycznym.<br />
            3. Na wymienione części i wykonane usługi warsztat udziela gwarancji zgodnie z obowiązującymi przepisami Kodeksu Cywilnego.
          </p>

          <div className="grid grid-cols-2 gap-12 pt-8">
            <div className="text-center border-t border-slate-400 pt-1">
              <span className="text-[10px] font-semibold text-slate-700">Podpis Doradcy Serwisowego</span>
            </div>
            <div className="text-center border-t border-slate-400 pt-1">
              <span className="text-[10px] font-semibold text-slate-700">Podpis Zleceniodawcy / Klienta</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

