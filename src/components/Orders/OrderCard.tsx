import React from 'react';
import { RepairOrder } from '../../types/workshop';
import { useWorkshop } from '../../context/WorkshopContext';
import { LicensePlate } from '../Common/LicensePlate';
import { formatCurrency, PRIORITY_CONFIG } from '../../utils/formatters';
import {
  Wrench,
  AlertTriangle,
  Phone,
  Printer,
  CheckCircle2,
  MapPin,
  ClipboardCheck
} from 'lucide-react';

interface OrderCardProps {
  order: RepairOrder;
  onOpenDetails: (id: string) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onOpenDetails }) => {
  const {
    getCustomer,
    getVehicle,
    getMechanic,
    getBay,
    setPrintingOrderId,
    setClientReportOrderId
  } = useWorkshop();

  const customer = getCustomer(order.customerId);
  const vehicle = getVehicle(order.vehicleId);
  const mechanic = getMechanic(order.assignedMechanicId);
  const bay = getBay(order.repairBayId);

  const priorityMeta = PRIORITY_CONFIG[order.priority];
  const damagesCount = order.inspection?.damages?.length || 0;

  return (
    <div
      onClick={() => onOpenDetails(order.id)}
      className="group relative bg-white hover:bg-slate-50/70 border border-slate-200 hover:border-brand-400 rounded-2xl p-4 transition-all shadow-sm hover:shadow-md cursor-pointer flex flex-col justify-between gap-3"
    >
      {/* Top: Order No, Priority & Quick Client Report / Print */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono text-xs font-bold text-slate-500 group-hover:text-brand-600">
            {order.orderNumber}
          </span>
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${priorityMeta.badge}`}>
            {priorityMeta.label}
          </span>
          {order.customerApproved && (
            <span className="text-emerald-600" title="Kosztorys zaakceptowany przez klienta online">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setClientReportOrderId(order.id)}
            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
            title="Pokaż raport wykonanych prac klientowi"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPrintingOrderId(order.id)}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            title="Drukuj kartę naprawy"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* SECTION 1: JAKIE AUTO */}
      <div className="space-y-2">
        {vehicle && <LicensePlate plateNumber={vehicle.plateNumber} size="sm" />}
        <div>
          <h4 className="font-black text-sm text-slate-900 truncate">
            {vehicle ? `${vehicle.make} ${vehicle.model}` : 'Nieznany pojazd'}
          </h4>
          {vehicle?.year && (
            <div className="text-[11px] text-slate-500 font-medium">
              {vehicle.year} r. {vehicle.engine && `• ${vehicle.engine}`}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: CO ROBIMY */}
      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 space-y-1">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
          {order.workPerformed ? 'Wykonane prace' : 'Opis usterki'}
        </div>
        <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed">
          {order.workPerformed || order.description}
        </p>
      </div>

      {/* SECTION 3: GDZIE / KTO / KLIENT */}
      <div className="space-y-1.5 text-xs border-t border-slate-100 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-800 font-bold truncate">{customer?.name}</span>
          {damagesCount > 0 && (
            <span
              className="shrink-0 flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md"
              title={`${damagesCount} uszkodzeń w protokole`}
            >
              <AlertTriangle className="w-3 h-3" /> {damagesCount}
            </span>
          )}
        </div>

        {customer?.phone && (
          <div className="flex items-center gap-1 text-[11px] text-brand-600 font-semibold">
            <Phone className="w-3 h-3" />
            <span>{customer.phone}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {bay && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded-md max-w-[110px] min-w-0"
                title={bay.name}
              >
                <MapPin className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">{bay.name.replace('Podnośnik Kolumnowy ', 'Podn. ').replace('Stanowisko ', 'St. ')}</span>
              </span>
            )}
            {mechanic && (
              <span
                className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md font-bold text-slate-800 border"
                style={{ backgroundColor: `${mechanic.color}18`, borderColor: `${mechanic.color}66` }}
              >
                <Wrench className="w-2.5 h-2.5" style={{ color: mechanic.color }} />
                {mechanic.name.split(' ')[0]}
              </span>
            )}
          </div>

          <span className="font-black text-sm text-slate-900 font-mono shrink-0">
            {formatCurrency(order.grandTotal)}
          </span>
        </div>
      </div>
    </div>
  );
};
