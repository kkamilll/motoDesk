import type { WorkshopSettings } from '../types/workshop.js';

export const DEFAULT_SETTINGS: WorkshopSettings = {
  workshopName: 'MotoDesk Serwis',
  subtitle: 'Profesjonalny Serwis Pojazdów Osobowych i Dostawczych',
  address: 'ul. Warsztatowa 12, 00-950 Warszawa',
  phone: '+48 22 123 45 67',
  email: 'biuro@motodesk.example',
  nip: '525-000-11-22',
  regon: '140000000',
  bankAccount: 'PL 42 1020 1026 0000 1234 5678 9012',
  defaultHourlyRate: 180,
  vatRate: 23,
  openingHours: 'Pn–Pt: 08:00–18:00, Sob: 09:00–14:00',
  website: 'https://motodesk.example'
};
