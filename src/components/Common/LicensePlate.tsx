import React from 'react';

interface LicensePlateProps {
  plateNumber: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const LicensePlate: React.FC<LicensePlateProps> = ({
  plateNumber,
  size = 'md',
  className = ''
}) => {
  const sizes = {
    sm: {
      wrapper: 'h-7 rounded-[5px] border-[1.5px]',
      band: 'w-4 px-0.5',
      stars: 'w-2.5 h-2.5',
      pl: 'text-[7px]',
      text: 'text-xs px-2 tracking-[0.12em]'
    },
    md: {
      wrapper: 'h-9 rounded-[6px] border-2',
      band: 'w-5 px-0.5',
      stars: 'w-3 h-3',
      pl: 'text-[8px]',
      text: 'text-sm px-2.5 tracking-[0.14em]'
    },
    lg: {
      wrapper: 'h-11 rounded-[7px] border-2',
      band: 'w-6 px-0.5',
      stars: 'w-3.5 h-3.5',
      pl: 'text-[9px]',
      text: 'text-lg px-3.5 tracking-[0.16em]'
    }
  };

  const s = sizes[size];

  return (
    <div
      className={`keep-light inline-flex items-stretch bg-white border-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.18)] ring-1 ring-inset ring-slate-200 select-none overflow-hidden shrink-0 ${s.wrapper} ${className}`}
      title={`Numer rejestracyjny: ${plateNumber}`}
    >
      {/* Authentic Polish EU Euroband */}
      <div
        className={`bg-[#003399] text-white flex flex-col items-center justify-between py-0.5 shrink-0 ${s.band}`}
      >
        {/* 12 EU stars circle */}
        <svg viewBox="0 0 24 24" className={`${s.stars} shrink-0`} aria-hidden="true">
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 12 + 8.5 * Math.cos(rad);
            const cy = 12 + 8.5 * Math.sin(rad);
            return <circle key={deg} cx={cx} cy={cy} r="1.25" fill="#FFCC00" />;
          })}
        </svg>
        <span className={`font-sans font-extrabold leading-none tracking-tight ${s.pl}`}>
          PL
        </span>
      </div>

      {/* Embossed Plate Number */}
      <div
        className={`flex items-center justify-center font-mono font-black text-slate-950 uppercase leading-none bg-gradient-to-b from-white via-white to-slate-100 ${s.text}`}
      >
        {plateNumber.toUpperCase()}
      </div>
    </div>
  );
};
