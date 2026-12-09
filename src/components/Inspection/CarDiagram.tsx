import React, { useState } from 'react';
import { VehicleDamage } from '../../types/workshop';
import { Trash2, Plus, AlertCircle, Info } from 'lucide-react';

interface CarDiagramProps {
  damages: VehicleDamage[];
  onChange: (damages: VehicleDamage[]) => void;
  readOnly?: boolean;
}

export const CarDiagram: React.FC<CarDiagramProps> = ({ damages, onChange, readOnly = false }) => {
  const [selectedDamageType, setSelectedDamageType] = useState<VehicleDamage['type']>('rysa');
  const [damageNote, setDamageNote] = useState('');
  const [hoveredPoint, setHoveredPoint] = useState<string | null>(null);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (readOnly) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);

    const newDamage: VehicleDamage = {
      id: `dmg-${Date.now()}`,
      x,
      y,
      type: selectedDamageType,
      notes: damageNote.trim() || getDefaultNote(selectedDamageType, x, y)
    };

    onChange([...damages, newDamage]);
    setDamageNote('');
  };

  const getDefaultNote = (type: VehicleDamage['type'], x: number, y: number): string => {
    let loc = '';
    if (y < 30) loc = 'Przód pojazdu / maska / zderzak';
    else if (y > 70) loc = 'Tył pojazdu / klapa / zderzak tylny';
    else if (x < 35) loc = 'Lewy bok / drzwi kierowcy';
    else if (x > 65) loc = 'Prawy bok / drzwi pasażera';
    else loc = 'Dach / szyba';

    const typeNames: Record<VehicleDamage['type'], string> = {
      rysa: 'Zarysowanie powłoki lakierniczej',
      wgniecenie: 'Wgniecenie poszycia',
      pekniecie: 'Pęknięcie elementu',
      korozja: 'Ognisko korozji'
    };

    return `${typeNames[type]} (${loc})`;
  };

  const removeDamage = (id: string) => {
    if (readOnly) return;
    onChange(damages.filter(d => d.id !== id));
  };

  const getDamageBadgeColor = (type: VehicleDamage['type']) => {
    switch (type) {
      case 'rysa': return 'bg-amber-500 text-black border-amber-400';
      case 'wgniecenie': return 'bg-rose-500 text-white border-rose-400';
      case 'pekniecie': return 'bg-purple-500 text-white border-purple-400';
      case 'korozja': return 'bg-orange-600 text-white border-orange-400';
    }
  };

  return (
    <div className="space-y-4">
      {/* Type Selector & Controls if not readOnly */}
      {!readOnly && (
        <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-brand-500" /> Wybierz rodzaj uszkodzenia do naniesienia:
            </span>
            <div className="flex gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setSelectedDamageType('rysa')}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  selectedDamageType === 'rysa'
                    ? 'bg-amber-500 text-slate-950 shadow-md font-bold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Rysa (R)
              </button>
              <button
                type="button"
                onClick={() => setSelectedDamageType('wgniecenie')}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  selectedDamageType === 'wgniecenie'
                    ? 'bg-rose-500 text-white shadow-md font-bold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Wgniecenie (W)
              </button>
              <button
                type="button"
                onClick={() => setSelectedDamageType('pekniecie')}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  selectedDamageType === 'pekniecie'
                    ? 'bg-purple-500 text-white shadow-md font-bold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Pęknięcie (P)
              </button>
              <button
                type="button"
                onClick={() => setSelectedDamageType('korozja')}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  selectedDamageType === 'korozja'
                    ? 'bg-orange-600 text-white shadow-md font-bold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Korozja (K)
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Opcjonalna uwaga przed kliknięciem na schemat (np. rysa 15cm na klamce)..."
              value={damageNote}
              onChange={(e) => setDamageNote(e.target.value)}
              className="flex-1 bg-slate-50 border border-slate-300 text-xs px-3 py-2 rounded-lg text-slate-900 focus:outline-none focus:border-brand-500"
            />
            <span className="text-xs text-slate-500 self-center hidden sm:inline">
              Kliknij na samochód, aby nanieść punkt
            </span>
          </div>
        </div>
      )}

      {/* Interactive Car Blueprint Container */}
      <div className="relative w-full max-w-xl mx-auto bg-white p-4 border border-slate-200 rounded-2xl flex items-center justify-center">
        <svg
          viewBox="0 0 300 500"
          className={`w-full max-h-[380px] drop-shadow-sm select-none ${
            readOnly ? '' : 'cursor-crosshair hover:brightness-105 transition-all'
          }`}
          onClick={handleSvgClick}
        >
          {/* Subtle Grid / Technical lines */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.5" />
            </pattern>
            <linearGradient id="carBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="glassGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0284c7" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#0369a1" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Grid background */}
          <rect width="300" height="500" fill="url(#grid)" opacity="0.4" rx="16" />

          {/* Car Outline - Top View Sedan/Estate */}
          <g transform="translate(25, 20)">
            {/* Wheels / Tires */}
            {/* Front Left */}
            <rect x="15" y="65" width="18" height="42" rx="5" fill="#090d16" stroke="#475569" strokeWidth="1.5" />
            {/* Front Right */}
            <rect x="217" y="65" width="18" height="42" rx="5" fill="#090d16" stroke="#475569" strokeWidth="1.5" />
            {/* Rear Left */}
            <rect x="15" y="340" width="18" height="45" rx="5" fill="#090d16" stroke="#475569" strokeWidth="1.5" />
            {/* Rear Right */}
            <rect x="217" y="340" width="18" height="45" rx="5" fill="#090d16" stroke="#475569" strokeWidth="1.5" />

            {/* Mirrors */}
            <path d="M 22 135 L 5 142 L 5 152 L 24 150 Z" fill="#334155" stroke="#64748b" strokeWidth="1" />
            <path d="M 228 135 L 245 142 L 245 152 L 226 150 Z" fill="#334155" stroke="#64748b" strokeWidth="1" />

            {/* Main Body Silhouette */}
            <path
              d="M 60 15 
                 C 90 8, 160 8, 190 15 
                 C 215 22, 226 50, 226 95 
                 C 226 130, 222 170, 222 230 
                 C 222 300, 226 350, 226 400 
                 C 226 430, 210 450, 185 455 
                 C 150 460, 100 460, 65 455 
                 C 40 450, 24 430, 24 400 
                 C 24 350, 28 300, 28 230 
                 C 28 170, 24 130, 24 95 
                 C 24 50, 35 22, 60 15 Z"
              fill="url(#carBodyGrad)"
              stroke="#64748b"
              strokeWidth="2.5"
            />

            {/* Bumpers & Hood Lines */}
            <path d="M 40 45 C 80 55, 170 55, 210 45" fill="none" stroke="#475569" strokeWidth="1.5" />
            <path d="M 50 15 C 80 85, 80 115, 60 125" fill="none" stroke="#334155" strokeWidth="1.2" />
            <path d="M 200 15 C 170 85, 170 115, 190 125" fill="none" stroke="#334155" strokeWidth="1.2" />

            {/* Front Windshield */}
            <path
              d="M 48 128 C 80 120, 170 120, 202 128 L 190 178 C 150 174, 100 174, 60 178 Z"
              fill="url(#glassGrad)"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />

            {/* Roof and Sunroof */}
            <rect x="62" y="190" width="126" height="120" rx="10" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
            <rect x="75" y="200" width="100" height="50" rx="6" fill="#090d16" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />

            {/* Rear Windshield */}
            <path
              d="M 60 322 C 100 326, 150 326, 190 322 L 202 365 C 170 372, 80 372, 48 365 Z"
              fill="url(#glassGrad)"
              stroke="#38bdf8"
              strokeWidth="1.5"
            />

            {/* Trunk line */}
            <path d="M 40 415 C 80 410, 170 410, 210 415" fill="none" stroke="#475569" strokeWidth="1.5" />

            {/* Headlights */}
            <ellipse cx="48" cy="22" rx="10" ry="5" fill="#fef08a" opacity="0.8" />
            <ellipse cx="202" cy="22" rx="10" ry="5" fill="#fef08a" opacity="0.8" />

            {/* Taillights */}
            <ellipse cx="42" cy="445" rx="12" ry="5" fill="#ef4444" opacity="0.8" />
            <ellipse cx="208" cy="445" rx="12" ry="5" fill="#ef4444" opacity="0.8" />

            {/* Orientation text */}
            <text x="125" y="42" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="bold" letterSpacing="2">PRZÓD</text>
            <text x="125" y="445" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="bold" letterSpacing="2">TYŁ</text>
          </g>

          {/* Render Damage Markers */}
          {damages.map((dmg, idx) => {
            const svgX = (dmg.x / 100) * 300;
            const svgY = (dmg.y / 100) * 500;
            const isHovered = hoveredPoint === dmg.id;

            let fillColor = '#f59e0b';
            let label = 'R';
            if (dmg.type === 'wgniecenie') { fillColor = '#f43f5e'; label = 'W'; }
            if (dmg.type === 'pekniecie') { fillColor = '#a855f7'; label = 'P'; }
            if (dmg.type === 'korozja') { fillColor = '#ea580c'; label = 'K'; }

            return (
              <g
                key={dmg.id}
                transform={`translate(${svgX}, ${svgY})`}
                className="transition-transform duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredPoint(dmg.id)}
                onMouseLeave={() => setHoveredPoint(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!readOnly) removeDamage(dmg.id);
                }}
              >
                {/* Ping animation effect */}
                <circle r={isHovered ? 15 : 10} fill={fillColor} opacity="0.3" className="animate-ping" />
                {/* Pin Circle */}
                <circle
                  r={isHovered ? 13 : 9}
                  fill={fillColor}
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="filter drop-shadow-md"
                />
                {/* Text identifier */}
                <text
                  textAnchor="middle"
                  dy="3.5"
                  fill="#ffffff"
                  fontSize={isHovered ? 10 : 8}
                  fontWeight="bold"
                >
                  {label}{idx + 1}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend Overlay */}
        <div className="absolute bottom-2 left-2 text-[10px] text-slate-500 bg-white/55 px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center gap-3">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Rysa</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Wgniecenie</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-500"></span> Pęknięcie</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-600"></span> Korozja</span>
        </div>
      </div>

      {/* List of Marked Damages */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>Zarejestrowane uszkodzenia karoserii ({damages.length}):</span>
          {damages.length > 0 && !readOnly && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-rose-600 hover:text-rose-300 text-[11px]"
            >
              Wyczyść wszystkie punkty
            </button>
          )}
        </div>

        {damages.length === 0 ? (
          <div className="text-center py-4 bg-slate-100 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
            Brak zaznaczonych uszkodzeń zewnętrznych (stan karoserii bez uwag).
          </div>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {damages.map((dmg, idx) => (
              <div
                key={dmg.id}
                onMouseEnter={() => setHoveredPoint(dmg.id)}
                onMouseLeave={() => setHoveredPoint(null)}
                className={`flex items-center justify-between p-2 rounded-lg border text-xs transition-colors ${
                  hoveredPoint === dmg.id
                    ? 'bg-slate-100 border-brand-500'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] border ${getDamageBadgeColor(dmg.type)}`}>
                    {dmg.type === 'rysa' ? 'R' : dmg.type === 'wgniecenie' ? 'W' : dmg.type === 'pekniecie' ? 'P' : 'K'}{idx + 1}
                  </span>
                  <div>
                    <span className="font-semibold text-slate-800 capitalize">{dmg.type}: </span>
                    <span className="text-slate-500">{dmg.notes}</span>
                  </div>
                </div>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => removeDamage(dmg.id)}
                    className="p-1 text-slate-500 hover:text-rose-600 rounded transition-colors"
                    title="Usuń uszkodzenie"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

