import type {
  Customer,
  InventoryItem,
  Mechanic,
  RepairBay,
  RepairOrder,
  ServiceReminder,
  Vehicle,
  VehicleHistoryEntry
} from '../../src/types/workshop.js';
import type { WorkshopRepository } from './types.js';

const DEMO_CUSTOMERS: Customer[] = [
  {
    id: 'c1',
    name: 'Janusz Kowalski',
    phone: '+48 601 234 567',
    email: 'j.kowalski@example.com',
    isCompany: false,
    address: 'ul. Marszałkowska 42/8, 00-590 Warszawa',
    notes: 'Stały klient, preferuje kontakt telefoniczny.',
    createdAt: '2024-01-15'
  },
  {
    id: 'c2',
    name: 'Trans-Logistics Sp. z o.o.',
    phone: '+48 22 890 12 34',
    email: 'flota@trans-logistics.pl',
    isCompany: true,
    companyName: 'Trans-Logistics Sp. z o.o.',
    nip: '5252819034',
    address: 'ul. Przemysłowa 15, 05-800 Pruszków',
    notes: 'Flota 8 aut dostawczych. Płatności przelewem 14 dni.',
    createdAt: '2023-11-04'
  },
  {
    id: 'c3',
    name: 'Anna Nowak',
    phone: '+48 502 987 654',
    email: 'anna.nowak@gmail.com',
    isCompany: false,
    address: 'al. Jerozolimskie 114 m 12, Warszawa',
    notes: 'Zawsze prosi o zachowanie wymienionych części do wglądu.',
    createdAt: '2024-02-20'
  },
  {
    id: 'c4',
    name: 'Piotr Wiśniewski',
    phone: '+48 693 456 789',
    email: 'p.wisniewski@autotech.pl',
    isCompany: true,
    companyName: 'AutoTech Usługi Inżynieryjne',
    nip: '7010459281',
    address: 'ul. Puławska 266, 02-684 Warszawa',
    notes: 'Faktura zawsze na NIP.',
    createdAt: '2024-03-01'
  },
  {
    id: 'c5',
    name: 'Tomasz Lewandowski',
    phone: '+48 784 112 233',
    email: 'tomek.lewy@o2.pl',
    isCompany: false,
    address: 'ul. Grochowska 88, 04-301 Warszawa',
    createdAt: '2024-04-10'
  }
];

const DEMO_VEHICLES: Vehicle[] = [
  {
    id: 'v1',
    customerId: 'c1',
    make: 'Volkswagen',
    model: 'Passat B8 Variant',
    year: 2018,
    vin: 'WVWZZZ3CZJE123456',
    plateNumber: 'WI 7890X',
    mileage: 184500,
    engine: '2.0 TDI (190 KM)',
    fuelType: 'Diesel',
    color: 'Czarny Metalik',
    notes: 'Skrzynia DSG DQ381, rozrząd robiony przy 150 tys. km'
  },
  {
    id: 'v2',
    customerId: 'c2',
    make: 'Ford',
    model: 'Transit Custom',
    year: 2021,
    vin: 'WF0YXXTTGYL987654',
    plateNumber: 'WPR 54321',
    mileage: 231400,
    engine: '2.0 EcoBlue (130 KM)',
    fuelType: 'Diesel',
    color: 'Biały',
    notes: 'Zabudowa kurierska, wzmocnione zawieszenie tylne'
  },
  {
    id: 'v3',
    customerId: 'c3',
    make: 'Toyota',
    model: 'Yaris Hybrid',
    year: 2020,
    vin: 'VNKKG3D340A456789',
    plateNumber: 'WA 99123',
    mileage: 52000,
    engine: '1.5 Hybrid (116 KM)',
    fuelType: 'Hybryda',
    color: 'Czerwony Perłowy',
    notes: 'Serwisowany wyłącznie na oleju 0W-16'
  },
  {
    id: 'v4',
    customerId: 'c4',
    make: 'BMW',
    model: 'Seria 5 G30 530d xDrive',
    year: 2019,
    vin: 'WBAJC91060G112233',
    plateNumber: 'WI 4455A',
    mileage: 142000,
    engine: '3.0 R6 TwinPower (265 KM)',
    fuelType: 'Diesel',
    color: 'Grafitowy (Sophisto Grey)',
    notes: 'Hamulce sportowe M-Pakiet (tarcze dwuczęściowe 348mm)'
  },
  {
    id: 'v5',
    customerId: 'c5',
    make: 'Audi',
    model: 'A4 B9 Avant',
    year: 2017,
    vin: 'WAUZZZF46HA334455',
    plateNumber: 'WX 67890',
    mileage: 168200,
    engine: '2.0 TFSI ultra (190 KM)',
    fuelType: 'Benzyna',
    color: 'Srebrny Florett',
    notes: 'Napęd quattro S-Tronic'
  }
];

const DEMO_MECHANICS: Mechanic[] = [
  {
    id: 'm1',
    name: 'Marek Szymański',
    role: 'Główny Mechanik / Mistrz',
    phone: '+48 501 100 200',
    specialization: 'Silniki, rozrządy, skrzynie automatyczne DSG',
    color: '#f97316'
  },
  {
    id: 'm2',
    name: 'Krzysztof Zieliński',
    role: 'Elektromechanik & Diagnosta',
    phone: '+48 502 200 300',
    specialization: 'Magistrale CAN, sterowniki ECU, hybrydy/EV',
    color: '#06b6d4'
  },
  {
    id: 'm3',
    name: 'Damian Kamiński',
    role: 'Mechanik Układów Jezdnych',
    phone: '+48 503 300 400',
    specialization: 'Zawieszenia, hamulce, geometria 3D, klimatyzacja',
    color: '#10b981'
  }
];

const DEMO_BAYS: RepairBay[] = [
  {
    id: 'bay1',
    name: 'Podnośnik Kolumnowy #1',
    type: 'podnosnik_kolumnowy',
    status: 'zajete',
    currentOrderId: 'ord-101'
  },
  {
    id: 'bay2',
    name: 'Podnośnik Kolumnowy #2',
    type: 'podnosnik_kolumnowy',
    status: 'zajete',
    currentOrderId: 'ord-102'
  },
  {
    id: 'bay3',
    name: 'Podnośnik Nożycowy #3',
    type: 'podnosnik_nozycowy',
    status: 'wolne'
  },
  {
    id: 'bay4',
    name: 'Stanowisko Diagnostyczne & EV',
    type: 'diagnostyka',
    status: 'zajete',
    currentOrderId: 'ord-103'
  },
  {
    id: 'bay5',
    name: 'Stanowisko Geometrii 3D Hunter',
    type: 'geometria',
    status: 'wolne'
  }
];

const DEMO_INVENTORY: InventoryItem[] = [
  {
    id: 'part1',
    sku: 'MOT-5W30-5L',
    oemNumber: '8100 X-CLEAN',
    name: 'Olej silnikowy Motul 8100 X-clean+ 5W30 5L',
    category: 'Oleje i płyny',
    manufacturer: 'Motul',
    stockQuantity: 18,
    minStock: 6,
    purchasePrice: 145.00,
    sellPrice: 220.00,
    unit: 'szt.',
    location: 'Regał A-01'
  },
  {
    id: 'part2',
    sku: 'FIL-MN-HU7020',
    oemNumber: '03N 115 562 B',
    name: 'Filtr oleju MANN-FILTER HU 7020 z (VAG 2.0 TDI)',
    category: 'Filtry',
    manufacturer: 'MANN-FILTER',
    stockQuantity: 12,
    minStock: 4,
    purchasePrice: 24.50,
    sellPrice: 48.00,
    unit: 'szt.',
    location: 'Półka F-12'
  },
  {
    id: 'part3',
    sku: 'BRK-ATE-130460',
    oemNumber: '34 11 6 889 585',
    name: 'Klocki hamulcowe przód ATE Ceramic (BMW G30)',
    category: 'Układ hamulcowy',
    manufacturer: 'ATE',
    stockQuantity: 3,
    minStock: 2,
    purchasePrice: 260.00,
    sellPrice: 410.00,
    unit: 'kpl.',
    location: 'Regał H-04'
  },
  {
    id: 'part4',
    sku: 'BRK-ATE-DISC-348',
    oemNumber: '34 11 6 860 911',
    name: 'Tarcza hamulcowa wentylowana 348mm ATE',
    category: 'Układ hamulcowy',
    manufacturer: 'ATE',
    stockQuantity: 2,
    minStock: 2,
    purchasePrice: 380.00,
    sellPrice: 560.00,
    unit: 'szt.',
    location: 'Regał H-08'
  },
  {
    id: 'part5',
    sku: 'FIL-KNE-LAK490',
    oemNumber: '5Q0 819 653',
    name: 'Filtr kabinowy z węglem aktywnym Knecht LAK 490',
    category: 'Filtry',
    manufacturer: 'Knecht / Mahle',
    stockQuantity: 8,
    minStock: 3,
    purchasePrice: 42.00,
    sellPrice: 75.00,
    unit: 'szt.',
    location: 'Półka F-03'
  },
  {
    id: 'part6',
    sku: 'TIM-CT1168WP1',
    oemNumber: '04L 198 119 A',
    name: 'Zestaw rozrządu z pompą wody Continental Contitech',
    category: 'Silnik',
    manufacturer: 'Continental',
    stockQuantity: 1,
    minStock: 2,
    purchasePrice: 520.00,
    sellPrice: 780.00,
    unit: 'kpl.',
    location: 'Magazyn Silniki R-2'
  },
  {
    id: 'part7',
    sku: 'SUS-LEM-36940',
    oemNumber: '1K0 407 365 C',
    name: 'Sworzeń wahacza przedniego LEMFÖRDER',
    category: 'Zawieszenie',
    manufacturer: 'Lemförder',
    stockQuantity: 6,
    minStock: 4,
    purchasePrice: 58.00,
    sellPrice: 95.00,
    unit: 'szt.',
    location: 'Kosz Z-05'
  },
  {
    id: 'part8',
    sku: 'BAT-VAR-AGM80',
    oemNumber: '000 915 105 CD',
    name: 'Akumulator VARTA Silver Dynamic AGM 80Ah 800A',
    category: 'Elektryka',
    manufacturer: 'Varta',
    stockQuantity: 4,
    minStock: 2,
    purchasePrice: 510.00,
    sellPrice: 699.00,
    unit: 'szt.',
    location: 'Paleta E-01'
  }
];

const DEMO_VEHICLE_HISTORY: VehicleHistoryEntry[] = [
  {
    id: 'vh-1',
    vehicleId: 'v1',
    orderNumber: 'WZ/2023/08/112',
    date: '2023-08-14',
    mileage: 151200,
    title: 'Wymiana kompletnego rozrządu z pompą wody + olej DSG',
    diagnosis: 'Przebieg kwalifikujący do wymiany paska rozrządu oraz oleju w skrzyni DQ381.',
    workPerformed: 'Wymieniono zestaw rozrządu Continental z pompą wody, zalano świeży płyn chłodniczy G12evo oraz wykonano wymianę oleju i filtra w skrzyni DSG.',
    partsUsed: ['Zestaw rozrządu Continental CT1168WP1', 'Olej przekładniowy DSG 6L', 'Filtr skrzyni DSG OEM'],
    recommendations: 'Następna wymiana oleju DSG przy 210 000 km.',
    mechanicName: 'Marek Szymański',
    totalCost: 2680,
    source: 'zlecenie',
    createdAt: '2023-08-14T16:00:00Z'
  },
  {
    id: 'vh-2',
    vehicleId: 'v1',
    orderNumber: 'WZ/2024/02/019',
    date: '2024-02-10',
    mileage: 169400,
    title: 'Przegląd olejowy + serwis klimatyzacji',
    workPerformed: 'Wymiana oleju 5W30, komplet filtrów, ozonowanie wnętrza i dezynfekcja parownika.',
    partsUsed: ['Olej Motul 8100 X-clean+ 5W30 5L', 'Filtr oleju MANN', 'Filtr kabinowy węglowy'],
    mechanicName: 'Damian Kamiński',
    totalCost: 640,
    source: 'zlecenie',
    createdAt: '2024-02-10T14:30:00Z'
  },
  {
    id: 'vh-3',
    vehicleId: 'v2',
    orderId: 'ord-104',
    orderNumber: 'WZ/2024/11/038',
    date: '2024-11-08',
    mileage: 231410,
    title: 'Wymiana paska osprzętu, alternatora oraz klocków tył',
    diagnosis: 'Zatarta rolka napinacza paska wielorowkowego, uszkodzone sprzęgiełko alternatora. Klocki tył zużyte do 1.5mm.',
    workPerformed: 'Wymieniono kompletny zestaw paska osprzętu Gates, nowy alternator Valeo 180A (ładowanie 14.3V) oraz klocki tylne Bosch po oczyszczeniu prowadnic.',
    partsUsed: ['Zestaw paska Gates Micro-V', 'Alternator Valeo 14V 180A', 'Klocki hamulcowe tył Bosch'],
    recommendations: 'Pojazd w pełni sprawny do długich tras.',
    mechanicName: 'Marek Szymański',
    totalCost: 2430,
    source: 'zlecenie',
    createdAt: '2024-11-08T15:00:00Z'
  }
];

const DEMO_REMINDERS: ServiceReminder[] = [
  {
    id: 'rem-1',
    vehicleId: 'v1',
    customerId: 'c1',
    orderId: 'ord-101',
    title: 'Kontrola klocków tylnych + serwis olejowy',
    dueDate: '2024-11-12',
    dueMileage: 199500,
    notes: 'Klient prosił o przypomnienie przed trasą świąteczną.',
    status: 'oczekujace',
    createdAt: '2024-11-08T10:00:00Z'
  },
  {
    id: 'rem-2',
    vehicleId: 'v4',
    customerId: 'c4',
    orderId: 'ord-102',
    title: 'Kontrola ułożenia nowych tarcz i klocków ATE po 500 km',
    dueDate: '2024-11-10',
    dueMileage: 142500,
    notes: 'Szybkie sprawdzenie bicia i poziomu płynu hamulcowego.',
    status: 'oczekujace',
    createdAt: '2024-11-08T11:00:00Z'
  },
  {
    id: 'rem-3',
    vehicleId: 'v3',
    customerId: 'c3',
    title: 'Okresowy przegląd układu hybrydowego + odgrzybianie klimatyzacji',
    dueDate: '2024-11-20',
    dueMileage: 60000,
    status: 'oczekujace',
    createdAt: '2024-11-08T12:00:00Z'
  }
];

const DEMO_ORDERS: RepairOrder[] = [
  {
    id: 'ord-101',
    orderNumber: 'WZ/2024/11/042',
    trackingCode: 'VW-7890X',
    vehicleId: 'v1',
    customerId: 'c1',
    status: 'w_trakcie',
    priority: 'normalny',
    repairBayId: 'bay1',
    assignedMechanicId: 'm1',
    description: 'Okresowy przegląd olejowy + wymiana filtrów oraz weryfikacja stuków w zawieszeniu przednim przy progach zwalniających.',
    customerIssues: [
      'Głuche stuki w prawym przednim kole na nierównościach',
      'Komunikat "Wymiana oleju za 500 km"',
      'Skrzypienie pedału sprzęgła / hamulca sporadycznie'
    ],
    diagnosis: 'Luz na tulei wahacza przedniego prawego (tylna duża tuleja). Olej silnikowy mocno przepracowany. Tarcze i klocki w stanie dobrym (zużycie ok. 35%).',
    workPerformed: 'Spuszczono zużyty olej silnikowy, wymieniono filtr oleju, powietrza, paliwa oraz kabinowy węglowy. Zalano świeży olej Motul 8100 X-clean+ 5W30 i zresetowano inspekcję serwisową. Zdemontowano oba wahacze przednie, wyprasowano zużyte tuleje i zamontowano nowe Lemförder. Na koniec wykonano pełną geometrię osi przedniej.',
    recommendations: 'Następna wymiana oleju za 15 000 km (przy 199 500 km) lub za 12 miesięcy. Zalecana kontrola klocków tylnych przy kolejnym przeglądzie.',
    laborItems: [
      { id: 'l1', description: 'Serwis olejowy z wymianą kompletu 4 filtrów', hours: 1.5, ratePerHour: 180, total: 270 },
      { id: 'l2', description: 'Wymiana tulei wahacza przedniego (L+P)', hours: 2.0, ratePerHour: 180, total: 360 },
      { id: 'l3', description: 'Geometria kół oś przednia', hours: 1.0, ratePerHour: 180, total: 180 }
    ],
    partItems: [
      { id: 'p1', partId: 'part1', name: 'Olej silnikowy Motul 8100 X-clean+ 5W30 5L', quantity: 1, unitPrice: 220, total: 220, status: 'magazyn' },
      { id: 'p2', partId: 'part2', name: 'Filtr oleju MANN HU 7020 z', quantity: 1, unitPrice: 48, total: 48, status: 'magazyn' },
      { id: 'p3', partId: 'part5', name: 'Filtr kabinowy węglowy Knecht LAK 490', quantity: 1, unitPrice: 75, total: 75, status: 'magazyn' },
      { id: 'p4', name: 'Tuleje wahacza Lemförder kpl. (2 szt.)', quantity: 1, unitPrice: 190, total: 190, status: 'dostarczone' }
    ],
    inspection: {
      fuelLevelPercent: 60,
      mileageIn: 184510,
      hasRegistrationDoc: true,
      hasKey: true,
      cleanInterior: true,
      damages: [
        { id: 'd1', x: 88, y: 35, type: 'rysa', notes: 'Rysa na tylnym zderzaku z prawej strony ok. 12cm' },
        { id: 'd2', x: 15, y: 72, type: 'wgniecenie', notes: 'Małe wgniecenie parkingowe na drzwiach kierowcy' }
      ],
      notes: 'Felgi 18 cali z zabezpieczeniem, klucz do kradzieży w bagażniku.'
    },
    estimatedCompletionDate: '2024-11-09T16:00:00',
    paymentStatus: 'nieoplacone',
    totalLabor: 810,
    totalParts: 533,
    grandTotal: 1343,
    createdAt: '2024-11-08T08:30:00',
    updatedAt: '2024-11-08T11:45:00'
  },
  {
    id: 'ord-102',
    orderNumber: 'WZ/2024/11/043',
    trackingCode: 'BMW-4455A',
    vehicleId: 'v4',
    customerId: 'c4',
    status: 'czesci',
    priority: 'wysoki',
    repairBayId: 'bay2',
    assignedMechanicId: 'm3',
    description: 'Kompleksowy serwis hamulców przód + tył (sportowe tarcze pływające M). Bicie kierownicy przy hamowaniu z prędkości powyżej 100 km/h.',
    customerIssues: [
      'Silne drgania na kierownicy przy mocniejszym dohamowaniu',
      'Piszczenie hamulców przy powolnej jeździe w korku',
      'Kontrolka zużycia klocków hamulcowych zapalona wczoraj'
    ],
    diagnosis: 'Zwichrowana prawa przednia tarcza hamulcowa (bicie osiowe 0.12mm przy normie do 0.03mm). Klocki przód zużyte do czujnika (2mm okładziny). Zaciski wymagają czyszczenia prowadnic.',
    workPerformed: 'Zdemontowano zaciski i stare tarcze hamulcowe. Oczyszczono piasty do czystego metalu i zmierzono bicie piast (0.01mm - w normie). Zamontowano nowe tarcze ATE 348mm. Oczekiwanie na dostawę klocków ATE Ceramic i czujnika zużycia.',
    recommendations: 'Przez pierwsze 300 km unikać gwałtownego hamowania w celu prawidłowego ułożenia klocków i tarcz.',
    laborItems: [
      { id: 'l1', description: 'Wymiana tarcz i klocków hamulcowych przód + czyszczenie zacisków', hours: 2.5, ratePerHour: 200, total: 500 },
      { id: 'l2', description: 'Wymiana płynu hamulcowego DOT 4 LV ciśnieniowo', hours: 1.0, ratePerHour: 200, total: 200 }
    ],
    partItems: [
      { id: 'p1', partId: 'part4', name: 'Tarcza hamulcowa wentylowana 348mm ATE (para)', quantity: 2, unitPrice: 560, total: 1120, status: 'magazyn' },
      { id: 'p2', partId: 'part3', name: 'Klocki hamulcowe przód ATE Ceramic', quantity: 1, unitPrice: 410, total: 410, status: 'zamowione' },
      { id: 'p3', name: 'Czujnik zużycia klocków przód ATE', quantity: 1, unitPrice: 65, total: 65, status: 'zamowione' },
      { id: 'p4', name: 'Płyn hamulcowy ATE SL6 DOT4 1L', quantity: 1, unitPrice: 45, total: 45, status: 'magazyn' }
    ],
    inspection: {
      fuelLevelPercent: 40,
      mileageIn: 142020,
      hasRegistrationDoc: true,
      hasKey: true,
      cleanInterior: true,
      damages: [],
      notes: 'Stan lakieru perfekcyjny, powłoka ceramiczna.'
    },
    estimatedCompletionDate: '2024-11-09T18:00:00',
    paymentStatus: 'nieoplacone',
    totalLabor: 700,
    totalParts: 1640,
    grandTotal: 2340,
    createdAt: '2024-11-08T09:15:00',
    updatedAt: '2024-11-08T10:30:00'
  },
  {
    id: 'ord-103',
    orderNumber: 'WZ/2024/11/040',
    trackingCode: 'TOY-99123',
    vehicleId: 'v3',
    customerId: 'c3',
    status: 'diagnoza',
    priority: 'normalny',
    repairBayId: 'bay4',
    assignedMechanicId: 'm2',
    description: 'Diagnostyka układu hybrydowego i klimatyzacji. Spadek wydajności chłodzenia latem, hałas wentylatora baterii trakcyjnej.',
    customerIssues: [
      'Głośny szum z kratek pod tylną kanapą przy ruszaniu',
      'Słabe chłodzenie klimatyzacji w ciepłe dni',
      'Żółty trójkąt ostrzegawczy pojawił się raz na autostradzie'
    ],
    diagnosis: 'Zabrudzony filtr kanału chłodzenia baterii trakcyjnej pod siedzeniem. Czynnik klimatyzacji R1234yf ubytek ok. 180g (brak nieszczelności na UV, naturalna strata).',
    laborItems: [
      { id: 'l1', description: 'Diagnostyka komputerowa systemu Toyota Hybrid Synergy Drive', hours: 1.0, ratePerHour: 220, total: 220 },
      { id: 'l2', description: 'Czyszczenie układu chłodzenia baterii HV i wymiana siatki filtracyjnej', hours: 1.0, ratePerHour: 200, total: 200 },
      { id: 'l3', description: 'Serwis klimatyzacji R1234yf (próżnia, uzupełnienie czynnika, ozonowanie)', hours: 1.5, ratePerHour: 200, total: 300 }
    ],
    partItems: [
      { id: 'p1', name: 'Czynnik chłodniczy R1234yf (180g)', quantity: 1, unitPrice: 160, total: 160, status: 'magazyn' },
      { id: 'p2', name: 'Filtr kanału wentylacyjnego akumulatora OEM Toyota', quantity: 1, unitPrice: 85, total: 85, status: 'dostarczone' }
    ],
    inspection: {
      fuelLevelPercent: 75,
      mileageIn: 52010,
      hasRegistrationDoc: true,
      hasKey: true,
      cleanInterior: true,
      damages: [
        { id: 'd1', x: 25, y: 12, type: 'rysa', notes: 'Zarysowanie na lewym przednim błotniku' }
      ],
      notes: 'Kluczyk hands-free, gaśnica pod fotelem.'
    },
    estimatedCompletionDate: '2024-11-09T14:00:00',
    paymentStatus: 'nieoplacone',
    totalLabor: 720,
    totalParts: 245,
    grandTotal: 965,
    createdAt: '2024-11-07T14:10:00',
    updatedAt: '2024-11-08T09:00:00'
  },
  {
    id: 'ord-104',
    orderNumber: 'WZ/2024/11/038',
    trackingCode: 'FRD-54321',
    customerApproved: true,
    customerApprovedAt: '2024-11-06T12:15:00',
    vehicleId: 'v2',
    customerId: 'c2',
    status: 'gotowe',
    priority: 'pilny',
    assignedMechanicId: 'm1',
    description: 'Wymiana paska osprzętu, alternatora oraz klocków tył w Fordzie Transit kurierskim. Auto potrzebne na poniedziałkową trasę.',
    customerIssues: [
      'Pisk pod maską przy uruchamianiu na zimnym silniku',
      'Czerwona kontrolka akumulatora migająca przy obciążeniu reflektorami',
      'Komunikat klocków z tyłu'
    ],
    diagnosis: 'Zatarta rolka napinacza paska wielorowkowego, uszkodzone sprzęgiełko alternatora. Klocki hamulcowe tył zużyte do 1.5mm.',
    workPerformed: 'Wymieniono kompletny zestaw paska osprzętu z napinaczem i rolkami Gates oraz zamontowano nowy alternator Valeo 180A. Sprawdzono ładowanie pod pełnym obciążeniem (14.3V - idealne). Wprowadzono elektryczny hamulec postojowy w tryb serwisowy, oczyszczono prowadnice zacisków i założono nowe klocki tylne Bosch. Wykonano jazdę próbną.',
    recommendations: 'Pojazd w pełni sprawny do długich tras. Kontrola napięcia paska przy kolejnym serwisie olejowym.',
    laborItems: [
      { id: 'l1', description: 'Wymiana paska wielorowkowego z kompletem rolek i napinaczem', hours: 2.0, ratePerHour: 180, total: 360 },
      { id: 'l2', description: 'Regeneracja / montaż nowego alternatora Valeo', hours: 1.5, ratePerHour: 180, total: 270 },
      { id: 'l3', description: 'Wymiana klocków hamulcowych tył ze zwolnieniem zacisku elektrycznego', hours: 1.5, ratePerHour: 180, total: 270 }
    ],
    partItems: [
      { id: 'p1', name: 'Zestaw paska klinowego z rolkami Gates Micro-V', quantity: 1, unitPrice: 380, total: 380, status: 'magazyn' },
      { id: 'p2', name: 'Alternator Valeo 14V 180A', quantity: 1, unitPrice: 940, total: 940, status: 'dostarczone' },
      { id: 'p3', name: 'Klocki hamulcowe tył Bosch', quantity: 1, unitPrice: 210, total: 210, status: 'magazyn' }
    ],
    inspection: {
      fuelLevelPercent: 90,
      mileageIn: 231410,
      hasRegistrationDoc: true,
      hasKey: true,
      cleanInterior: false,
      damages: [
        { id: 'd1', x: 92, y: 50, type: 'wgniecenie', notes: 'Wgniecione tylne prawe drzwi skrzydłowe' },
        { id: 'd2', x: 45, y: 88, type: 'rysa', notes: 'Przetarty zderzak boczny z lewej' }
      ],
      notes: 'Pojazd firmowy, na pace regały magazynowe.'
    },
    estimatedCompletionDate: '2024-11-08T15:00:00',
    completedDate: '2024-11-08T14:45:00',
    paymentStatus: 'oplacone',
    paymentMethod: 'przelew',
    totalLabor: 900,
    totalParts: 1530,
    grandTotal: 2430,
    createdAt: '2024-11-06T10:00:00',
    updatedAt: '2024-11-08T15:00:00'
  },
  {
    id: 'ord-105',
    orderNumber: 'WZ/2024/11/044',
    trackingCode: 'AUD-67890',
    vehicleId: 'v5',
    customerId: 'c5',
    status: 'nowe',
    priority: 'normalny',
    assignedMechanicId: 'm3',
    description: 'Przyjęcie na diagnostykę zawieszenia i wymianę oleju w skrzyni biegów S-Tronic.',
    customerIssues: [
      'Lekkie szarpanie przy redukcji z 2 na 1 bieg przy dojeździe do świateł',
      'Przegląd przed podróżą zimową w Alpy'
    ],
    laborItems: [],
    partItems: [],
    inspection: {
      fuelLevelPercent: 50,
      mileageIn: 168210,
      hasRegistrationDoc: true,
      hasKey: true,
      cleanInterior: true,
      damages: [],
      notes: 'Brak widocznych uszkodzeń karoserii.'
    },
    paymentStatus: 'nieoplacone',
    totalLabor: 0,
    totalParts: 0,
    grandTotal: 0,
    createdAt: '2024-11-08T11:20:00',
    updatedAt: '2024-11-08T11:20:00'
  }
];

/** Stanowiska startowe dla nowej, pustej instalacji. */
export const DEFAULT_BAYS: RepairBay[] = DEMO_BAYS.map(({ id, name, type }) => ({ id, name, type, status: 'wolne' }));

/** Dzień, względem którego zapisano daty w powyższych danych. */
const REFERENCE_DAY = Date.UTC(2024, 10, 8);
const DAY_MS = 86_400_000;

/**
 * Zwraca kopię danych demo z datami przesuniętymi tak, by dzień odniesienia wypadał dzisiaj -
 * dzięki temu kalendarz, przypomnienia i finanse zawsze pokazują aktualny przykład.
 */
function buildDemoData(now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const offsetMs = Math.round((today - REFERENCE_DAY) / DAY_MS) * DAY_MS;

  const shift = <T>(value: T): T => {
    if (typeof value === 'string') {
      const m = /^(\d{4}-\d{2}-\d{2})(T.*)?$/.exec(value);
      if (!m) return value;
      const day = new Date(Date.parse(`${m[1]}T00:00:00Z`) + offsetMs).toISOString().slice(0, 10);
      return `${day}${m[2] ?? ''}` as T;
    }
    if (Array.isArray(value)) return value.map(shift) as T;
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shift(v)])) as T;
    }
    return value;
  };

  /** Numer zlecenia musi odpowiadać miesiącowi z daty utworzenia. */
  const renumber = (orderNumber: string, date: string) =>
    `WZ/${date.slice(0, 4)}/${date.slice(5, 7)}/${orderNumber.split('/').pop()}`;

  const orders = shift(DEMO_ORDERS).map(o => ({ ...o, orderNumber: renumber(o.orderNumber, o.createdAt) }));
  const vehicleHistory = shift(DEMO_VEHICLE_HISTORY).map(h => ({
    ...h,
    orderNumber: orders.find(o => o.id === h.orderId)?.orderNumber ?? (h.orderNumber && renumber(h.orderNumber, h.date))
  }));

  return {
    customers: shift(DEMO_CUSTOMERS),
    vehicles: DEMO_VEHICLES,
    mechanics: DEMO_MECHANICS,
    bays: DEMO_BAYS,
    inventory: DEMO_INVENTORY,
    orders,
    vehicleHistory,
    reminders: shift(DEMO_REMINDERS)
  };
}

/** Zastępuje dane warsztatu fikcyjnym zestawem demonstracyjnym. */
export async function loadDemoData(repo: WorkshopRepository): Promise<void> {
  const demo = buildDemoData();
  await repo.clearWorkshopData();
  for (const x of demo.customers) await repo.saveCustomer(x);
  for (const x of demo.vehicles) await repo.saveVehicle(x);
  for (const x of demo.mechanics) await repo.saveMechanic(x);
  for (const x of demo.bays) await repo.saveBay(x);
  for (const x of demo.inventory) await repo.saveInventoryItem(x);
  for (const x of demo.orders) await repo.saveOrder(x);
  for (const x of demo.vehicleHistory) await repo.saveVehicleHistory(x);
  for (const x of demo.reminders) await repo.saveReminder(x);
}
