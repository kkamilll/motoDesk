import React, { useEffect, useState } from 'react';
import {
  Wrench,
  Car,
  ShieldCheck,
  Clock,
  Phone,
  Mail,
  MapPin,
  Search,
  Calendar,
  CheckCircle2,
  ArrowRight,
  Lock,
  Cpu,
  Disc,
  Snowflake,
  Gauge,
  ClipboardCheck,
  AlertCircle
} from 'lucide-react';
import { DEFAULT_SETTINGS } from '../../data/defaultSettings';
import { apiRequest } from '../../api/client';
import { appUrl } from '../../paths';

interface PublicWorkshopInfo {
  workshopName: string;
  subtitle: string;
  address: string;
  phone: string;
  email: string;
  openingHours: string;
  defaultHourlyRate: number;
  website: string;
  baysCount: number;
  mechanicsCount: number;
}

interface LandingPageProps {
  onOpenStaffLogin: () => void;
  onOpenPublicTracker: (code: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenStaffLogin,
  onOpenPublicTracker
}) => {
  const [info, setInfo] = useState<PublicWorkshopInfo>({
    workshopName: DEFAULT_SETTINGS.workshopName,
    subtitle: DEFAULT_SETTINGS.subtitle,
    address: DEFAULT_SETTINGS.address,
    phone: DEFAULT_SETTINGS.phone,
    email: DEFAULT_SETTINGS.email,
    openingHours: DEFAULT_SETTINGS.openingHours,
    defaultHourlyRate: DEFAULT_SETTINGS.defaultHourlyRate,
    website: DEFAULT_SETTINGS.website,
    baysCount: 5,
    mechanicsCount: 3
  });

  // Status tracker input
  const [trackingCode, setTrackingCode] = useState('');

  // Online booking form
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleMakeModel, setVehicleMakeModel] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [serviceType, setServiceType] = useState('Przegląd olejowy / Okresowy');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().split('T')[0];

  useEffect(() => {
    apiRequest<PublicWorkshopInfo>('/api/public/workshop')
      .then((data) => {
        if (data) setInfo(data);
      })
      .catch(() => {});
  }, []);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingCode.trim()) return;
    onOpenPublicTracker(trackingCode.trim().toUpperCase());
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    setBookingSuccess(null);
    setSubmitting(true);
    try {
      const body = await apiRequest<{ message?: string }>('/api/public/bookings', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          phone,
          email,
          vehicleMakeModel,
          plateNumber,
          preferredDate,
          serviceType,
          notes
        })
      });
      setBookingSuccess(body.message || 'Zgłoszenie przyjęte!');
      setCustomerName('');
      setPhone('');
      setEmail('');
      setVehicleMakeModel('');
      setPlateNumber('');
      setNotes('');
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Błąd wysyłania zgłoszenia.');
    } finally {
      setSubmitting(false);
    }
  };

  const services = [
    {
      icon: Wrench,
      title: 'Przeglądy i Serwis Olejowy',
      desc: 'Kompleksowa wymiana oleju, filtrów, płynów eksploatacyjnych oraz pełna kontrola przed trasą lub przeglądem.',
      price: `od ${Math.round(info.defaultHourlyRate * 1.2)} zł`
    },
    {
      icon: Disc,
      title: 'Hamulce i Zawieszenie',
      desc: 'Wymiana tarcz, klocków, regeneracja zacisków, wahacze, amortyzatory oraz pomiar bicia piast.',
      price: `od ${Math.round(info.defaultHourlyRate * 1.5)} zł`
    },
    {
      icon: Cpu,
      title: 'Diagnostyka Komputerowa',
      desc: 'Odczyt i analiza błędów ECU/OBD2, magistrala CAN, diagnostyka DPF, wtryskiwaczy oraz układów hybrydowych.',
      price: `od ${info.defaultHourlyRate} zł`
    },
    {
      icon: Snowflake,
      title: 'Serwis Klimatyzacji',
      desc: 'Uzupełnianie czynnika R134a i R1234yf, testy szczelności, ozonowanie wnętrza oraz wymiana skraplaczy.',
      price: 'od 220 zł'
    },
    {
      icon: Gauge,
      title: 'Rozrządy, Silniki i Skrzynie',
      desc: 'Wymiana zestawów rozrządu, sprzęgieł, dwumas oraz dynamiczna wymiana oleju w skrzyniach automatycznych.',
      price: 'wycena indyw.'
    },
    {
      icon: Car,
      title: 'Geometria 3D i Obsługa Flot',
      desc: 'Precyzyjne ustawianie geometrii zawieszenia oraz priorytetowa obsługa flot firmowych z fakturą zbiorczą.',
      price: 'od 180 zł'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Public Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-xl backdrop-saturate-150 border-b border-slate-200/80 shadow-[0_1px_0_rgba(255,255,255,0.7),0_8px_24px_-16px_rgba(15,23,42,0.2)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a href="#top" className="flex items-center gap-2.5 min-w-0 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 flex items-center justify-center text-white font-black shadow-glow ring-1 ring-white/30 shrink-0 transition-transform group-hover:scale-105">
              <Wrench className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <div className="font-black text-base text-slate-900 truncate">{info.workshopName}</div>
              <div className="text-[11px] text-slate-500 hidden sm:block truncate">{info.subtitle}</div>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#uslugi" className="hover:text-brand-600 transition-colors">Usługi</a>
            <a href="#jak-dzialamy" className="hover:text-brand-600 transition-colors">Jak działamy</a>
            <a href="#rezerwacja" className="hover:text-brand-600 transition-colors">Umów wizytę</a>
            <a href="#kontakt" className="hover:text-brand-600 transition-colors">Kontakt</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <a
              href={`tel:${info.phone.replace(/\s+/g, '')}`}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-brand-600 px-3 py-2 rounded-xl bg-slate-100 hover:bg-orange-50 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-brand-600" />
              <span>{info.phone}</span>
            </a>

            <a
              href="#rezerwacja"
              className="px-3 sm:px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-sm transition-colors whitespace-nowrap"
            >
              Umów wizytę
            </a>

            <button
              onClick={onOpenStaffLogin}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors whitespace-nowrap"
              title="Logowanie dla pracowników i właściciela warsztatu"
            >
              <Lock className="w-3.5 h-3.5 text-orange-400" />
              <span className="hidden md:inline">Panel Pracownika</span>
              <span className="md:hidden">Panel</span>
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION WITH REAL WORKSHOP PHOTOGRAPHY */}
      <section id="top" className="bg-ink-950 text-white relative overflow-hidden">
        <img
          src={appUrl('/images/hero-workshop.jpg')}
          alt="Nowoczesna hala warsztatu samochodowego"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink-950/95 via-ink-900/85 to-ink-900/65" />
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-brand-500/20 blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 bg-brand-500/15 border border-brand-500/30 text-orange-300 px-3 py-1 rounded-full text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>Gwarancja na części i robociznę • Podgląd naprawy online 24/7</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight text-white">
              Profesjonalny serwis samochodowy z{' '}
              <span className="text-brand-400">pełną przejrzystością</span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Koniec z niespodziankami przy odbiorze auta. U nas dostajesz dokładną diagnozę, kosztorys
              do akceptacji jednym kliknięciem na telefonie oraz pełny raport wykonanych prac i wymienionych części.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#rezerwacja"
                className="flex items-center gap-2 px-6 py-3.5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-sm rounded-2xl shadow-lg shadow-brand-500/25 transition-all"
              >
                <Calendar className="w-4 h-4" />
                <span>Umów wizytę online</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href={`tel:${info.phone.replace(/\s+/g, '')}`}
                className="flex items-center gap-2 px-5 py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-sm rounded-2xl transition-colors"
              >
                <Phone className="w-4 h-4 text-orange-400" />
                <span>Zadzwoń: {info.phone}</span>
              </a>
            </div>

            {/* Trust Numbers */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800 max-w-lg">
              <div>
                <div className="text-2xl font-black font-mono text-white">{info.baysCount}</div>
                <div className="text-xs text-slate-400">Stanowisk na hali</div>
              </div>
              <div>
                <div className="text-2xl font-black font-mono text-brand-400">100%</div>
                <div className="text-xs text-slate-400">Jasny kosztorys</div>
              </div>
              <div>
                <div className="text-2xl font-black font-mono text-emerald-400">24/7</div>
                <div className="text-xs text-slate-400">Status auta online</div>
              </div>
            </div>
          </div>

          {/* Right: Live Client Status Lookup Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-base text-slate-900">Sprawdź status swojego auta</h2>
                  <p className="text-xs text-slate-500">Wpisz kod z potwierdzenia przyjęcia pojazdu</p>
                </div>
              </div>

              <form onSubmit={handleTrack} className="space-y-3">
                <input
                  type="text"
                  placeholder="Wpisz kod zlecenia (np. VW-7890X)"
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-sm font-mono uppercase text-slate-900 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
                />
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl transition-colors"
                >
                  <span>Zobacz postęp prac i kosztorys</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-3 border-t border-slate-200 space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Aktualny etap naprawy na żywo</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Akceptacja kosztorysu jednym kliknięciem</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Lista wymienionych części i zalecenia mechanika</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES SECTION */}
      <section id="uslugi" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-10 w-full">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
            Nasza oferta
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
            Kompleksowa obsługa aut osobowych i dostawczych
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((srv) => {
            const Icon = srv.icon;
            return (
              <div
                key={srv.title}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md hover:border-brand-300 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-brand-600">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-extrabold text-base text-slate-900">{srv.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{srv.desc}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-semibold">Orientacyjnie:</span>
                  <span className="font-mono font-extrabold text-brand-600 text-sm">{srv.price}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* VISUAL WORKSHOP GALLERY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
              Standard serwisu
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Nasz warsztat
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="group bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="aspect-[16/10] overflow-hidden bg-slate-200">
              <img
                src={appUrl('/images/hero-workshop.jpg')}
                alt="Nowoczesna hala naprawcza z podnośnikami"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
              />
            </div>
            <div className="p-4">
              <h3 className="font-extrabold text-sm text-slate-900">Hala i podnośniki</h3>
            </div>
          </div>

          <div className="group bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="aspect-[16/10] overflow-hidden bg-slate-200">
              <img
                src={appUrl('/images/service-diagnostics.jpg')}
                alt="Diagnostyka komputerowa ECU i OBD2"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
              />
            </div>
            <div className="p-4">
              <h3 className="font-extrabold text-sm text-slate-900">Diagnostyka komputerowa</h3>
            </div>
          </div>

          <div className="group bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all">
            <div className="aspect-[16/10] overflow-hidden bg-slate-200">
              <img
                src={appUrl('/images/service-brakes.jpg')}
                alt="Serwis układu hamulcowego i zawieszenia"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
              />
            </div>
            <div className="p-4">
              <h3 className="font-extrabold text-sm text-slate-900">Hamulce i podwozie</h3>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS STEP BY STEP */}
      <section id="jak-dzialamy" className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-600">
              Przejrzysty proces
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Jak wygląda naprawa krok po kroku?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { step: '01', title: 'Umawiasz wizytę', desc: 'Online w 30 sekund lub telefonicznie - bez zbędnego czekania w kolejce.' },
              { step: '02', title: 'Przyjęcie i diagnoza', desc: 'Sporządzamy protokół stanu auta i rzetelnie diagnozujemy przyczynę usterki.' },
              { step: '03', title: 'Kosztorys na telefon', desc: 'Otrzymujesz link ze szczegółową wyceną. Naprawiamy dopiero po Twojej akceptacji.' },
              { step: '04', title: 'Odbiór z raportem', desc: 'Dostajesz auto po kontroli jakości wraz z pełnym wykazem prac, części i zaleceń.' }
            ].map(item => (
              <div key={item.step} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="font-mono font-black text-2xl text-brand-600">{item.step}</div>
                <h3 className="font-extrabold text-base text-slate-900">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ONLINE BOOKING FORM */}
      <section id="rezerwacja" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 w-full">
        <div className="bg-white border border-slate-200 rounded-3xl shadow-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 bg-slate-900 text-white p-7 sm:p-9 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400">
                <ClipboardCheck className="w-4 h-4" />
                Rezerwacja online
              </div>
              <h2 className="text-2xl sm:text-3xl font-black leading-tight">
                Umów wizytę w naszym warsztacie
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Wypełnij krótki formularz - Twoje zgłoszenie trafi bezpośrednio do naszego doradcy serwisowego,
                który potwierdzi dogodną godzinę przyjęcia auta.
              </p>
            </div>

            <div className="space-y-3 text-sm text-slate-300 pt-4 border-t border-slate-800">
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-brand-400 shrink-0" />
                <span>{info.phone}</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-brand-400 shrink-0" />
                <span>{info.address}</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="w-4 h-4 text-brand-400 shrink-0" />
                <span>{info.openingHours}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-7 sm:p-9">
            {bookingSuccess ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-4">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className="text-xl font-black text-slate-900">Dziękujemy za zgłoszenie!</h3>
                <p className="text-sm text-slate-600 max-w-md">{bookingSuccess}</p>
                <button
                  type="button"
                  onClick={() => setBookingSuccess(null)}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
                >
                  Wyślij kolejne zgłoszenie
                </button>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="space-y-4">
                {bookingError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{bookingError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Imię i nazwisko *</label>
                    <input
                      type="text"
                      required
                      placeholder="np. Jan Kowalski"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Telefon kontaktowy *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+48 600 000 000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Marka i model pojazdu *</label>
                    <input
                      type="text"
                      required
                      placeholder="np. Audi A4 B9 2.0 TDI"
                      value={vehicleMakeModel}
                      onChange={(e) => setVehicleMakeModel(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Nr rejestracyjny (opcjonalnie)</label>
                    <input
                      type="text"
                      placeholder="np. WI 12345"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase text-slate-900 focus:bg-white focus:border-brand-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Rodzaj usługi</label>
                    <select
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                    >
                      <option>Przegląd olejowy / Okresowy</option>
                      <option>Hamulce / Zawieszenie</option>
                      <option>Diagnostyka komputerowa / Błąd silnika</option>
                      <option>Serwis klimatyzacji</option>
                      <option>Rozrząd / Sprzęgło / Skrzynia</option>
                      <option>Geometria 3D / Opony</option>
                      <option>Inna naprawa</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Preferowany termin *</label>
                    <input
                      type="date"
                      required
                      min={todayIso}
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Adres e-mail (opcjonalnie)</label>
                  <input
                    type="email"
                    placeholder="np. jan.kowalski@email.pl"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Opis usterki / uwagi</label>
                  <textarea
                    rows={3}
                    placeholder="Opisz krótko objawy lub zakres prac, który Cię interesuje..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-md transition-all"
                >
                  {submitting ? 'Wysyłanie zgłoszenia...' : 'Wyślij rezerwację wizyty'}
                </button>
                <p className="text-xs text-slate-500">
                  Dane z formularza ({info.workshopName}) wykorzystamy wyłącznie do umówienia i obsługi wizyty.
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer id="kontakt" className="bg-slate-900 text-slate-400 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs">
          <div className="space-y-1">
            <div className="font-black text-base text-white">{info.workshopName}</div>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-brand-400" /> {info.address}</span>
              <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-brand-400" /> {info.phone}</span>
              <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-brand-400" /> {info.email}</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span>{info.openingHours}</span>
            <button
              onClick={onOpenStaffLogin}
              className="text-slate-300 hover:text-white font-bold underline underline-offset-4"
            >
              Panel Pracownika
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
