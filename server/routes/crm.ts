import { Router } from 'express';
import { getRepo } from '../db/repo.js';
import { requireRole, type AuthedRequest } from '../permissions.js';
import {
  cleanDate,
  cleanString,
  cleanNumber,
  round2,
  sanitizeCustomerInput,
  sanitizeInspection,
  sanitizeVehicleInput
} from '../validation.js';
import { HttpError, ValidationError, found } from '../errors.js';
import { audit, param } from '../helpers.js';
import { createOrder, serialize } from '../services/orders.js';
import type {
  Customer,
  ServiceReminder,
  Vehicle,
  VehicleHistoryEntry
} from '../../src/types/workshop.js';

/** Ostatnie 9 cyfr - ten sam numer bywa zapisany z prefiksem +48 lub bez. */
const phoneKey = (phone: string) => phone.replace(/\D/g, '').slice(-9);
const plateKey = (plate?: string) => (plate ?? '').replace(/[\s-]/g, '').toUpperCase();

async function assertCustomerExists(id: string): Promise<void> {
  if (!(await getRepo().getCustomer(id))) throw new ValidationError('Wybrany klient nie istnieje.');
}

export function createCrmRouter(): Router {
  const router = Router();

  // Reminders
  router.get('/reminders', async (_req, res) => res.json(await getRepo().listReminders()));

  router.post('/reminders', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
    const repo = getRepo();
    const body = (req.body || {}) as Record<string, unknown>;
    const vehicleId = cleanString(body.vehicleId, 80);
    const vehicle = await repo.getVehicle(vehicleId);
    if (!vehicle) {
      res.status(400).json({ error: 'Wybierz istniejący pojazd.' });
      return;
    }
    const title = cleanString(body.title, 200);
    const dueDate = cleanDate(body.dueDate);
    if (!title || !dueDate) {
      res.status(400).json({ error: 'Podaj tytuł przypomnienia i termin.' });
      return;
    }

    const reminder: ServiceReminder = {
      id: `rem-${crypto.randomUUID()}`,
      vehicleId: vehicle.id,
      customerId: vehicle.customerId,
      orderId: cleanString(body.orderId, 80) || undefined,
      title,
      dueDate,
      dueMileage: body.dueMileage ? Math.round(cleanNumber(body.dueMileage, 0, 5_000_000, 0)) : undefined,
      notes: cleanString(body.notes, 600) || undefined,
      status: 'oczekujace',
      createdAt: new Date().toISOString()
    };
    res.status(201).json(await repo.saveReminder(reminder));
  });

  router.patch('/reminders/:id', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
    const repo = getRepo();
    const existing = found(await repo.getReminder(param(req.params.id)), 'Przypomnienie nie istnieje.');
    const body = (req.body || {}) as Record<string, unknown>;
    const allowed = ['oczekujace', 'wyslane', 'zrealizowane'] as const;
    const status = allowed.includes(body.status as ServiceReminder['status'])
      ? (body.status as ServiceReminder['status'])
      : existing.status;

    const updated: ServiceReminder = {
      ...existing,
      status,
      title: body.title !== undefined ? cleanString(body.title, 200) || existing.title : existing.title,
      dueDate: body.dueDate !== undefined ? cleanDate(body.dueDate) || existing.dueDate : existing.dueDate,
      notes: body.notes !== undefined ? cleanString(body.notes, 600) || undefined : existing.notes,
      sentAt: status === 'wyslane' ? new Date().toISOString() : existing.sentAt
    };
    res.json(await repo.saveReminder(updated));
  });

  router.delete('/reminders/:id', requireRole('admin', 'doradca'), async (req, res) => {
    await getRepo().deleteReminder(param(req.params.id));
    res.json({ ok: true });
  });

  // Vehicle Permanent Service History
  router.get('/vehicles/:id/history', async (req, res) => {
    res.json(await getRepo().listVehicleHistory(param(req.params.id)));
  });

  router.post('/vehicles/:id/history', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const vehicleId = param(req.params.id);
    const vehicle = found(await repo.getVehicle(vehicleId), 'Pojazd nie istnieje.');

    const body = (req.body || {}) as Record<string, unknown>;
    const title = cleanString(body.title, 200);
    const workPerformed = cleanString(body.workPerformed, 4000);
    if (!title || !workPerformed) {
      res.status(400).json({ error: 'Tytuł oraz opis wykonanych prac są wymagane.' });
      return;
    }

    const mileage = Math.round(cleanNumber(body.mileage, 0, 5_000_000, vehicle.mileage));
    const partsUsed = Array.isArray(body.partsUsed)
      ? body.partsUsed.slice(0, 60).map(s => cleanString(s, 180)).filter(Boolean)
      : typeof body.partsUsed === 'string'
      ? body.partsUsed.split(',').map(s => s.trim()).filter(Boolean).slice(0, 60)
      : [];

    const entry: VehicleHistoryEntry = {
      id: `vh-${crypto.randomUUID()}`,
      vehicleId,
      date: cleanDate(body.date) || new Date().toISOString().split('T')[0],
      mileage,
      title,
      diagnosis: cleanString(body.diagnosis, 2000) || undefined,
      workPerformed,
      partsUsed,
      recommendations: cleanString(body.recommendations, 1500) || undefined,
      mechanicName: cleanString(body.mechanicName, 120) || req.user!.name,
      totalCost: round2(cleanNumber(body.totalCost, 0, 1_000_000, 0)),
      source: 'reczny',
      createdAt: new Date().toISOString()
    };

    await repo.saveVehicleHistory(entry);
    let updatedVehicle = vehicle;
    if (mileage > vehicle.mileage) {
      updatedVehicle = await repo.saveVehicle({ ...vehicle, mileage });
    }

    res.status(201).json({ entry, vehicle: updatedVehicle });
  });

  router.delete('/vehicles/:id/history/:entryId', requireRole('admin'), async (req, res) => {
    await getRepo().deleteVehicleHistory(param(req.params.entryId));
    res.json({ ok: true });
  });

  // Online Bookings management
  router.get('/bookings', async (_req, res) => res.json(await getRepo().listBookings()));

  router.delete('/bookings/:id', requireRole('admin', 'doradca'), async (req, res) => {
    await getRepo().deleteBooking(param(req.params.id));
    res.json({ ok: true });
  });

  router.post('/bookings/:id/convert', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const result = await serialize(async () => {
      const booking = found(await repo.getBooking(param(req.params.id)), 'Rezerwacja nie istnieje.');
      if (booking.convertedOrderId) throw new HttpError(409, 'Ta rezerwacja została już zamieniona w zlecenie.');

      // Stały klient (ten sam telefon) i jego auto (ta sama tablica) nie są zakładane drugi raz
      const phone = phoneKey(booking.phone);
      const customer =
        (await repo.listCustomers()).find(c => phoneKey(c.phone) === phone) ??
        (await repo.saveCustomer({
          id: `c-${crypto.randomUUID()}`,
          name: booking.customerName,
          phone: booking.phone,
          email: booking.email || '',
          isCompany: false,
          address: '',
          notes: 'Klient z rezerwacji online',
          createdAt: new Date().toISOString().split('T')[0]
        }));

      const plate = plateKey(booking.plateNumber);
      const [make, ...model] = booking.vehicleMakeModel.trim().split(/\s+/);
      const vehicle =
        (plate
          ? (await repo.listVehicles()).find(v => v.customerId === customer.id && plateKey(v.plateNumber) === plate)
          : undefined) ??
        (await repo.saveVehicle({
          id: `v-${crypto.randomUUID()}`,
          customerId: customer.id,
          make: make || 'Pojazd',
          model: model.join(' ') || '-',
          year: new Date().getFullYear(),
          vin: '',
          plateNumber: booking.plateNumber || 'BRAK',
          mileage: 0,
          engine: '',
          fuelType: 'Benzyna',
          color: '',
          notes: 'Dane z rezerwacji online - uzupełnij rocznik, silnik i VIN przy przyjęciu.'
        }));

      const { order } = await createOrder({
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: 'nowe',
        priority: 'normalny',
        description: `${booking.serviceType}${booking.notes ? ` - ${booking.notes}` : ''}`,
        customerIssues: [booking.notes || booking.serviceType],
        laborItems: [],
        partItems: [],
        inspection: sanitizeInspection({
          mileageIn: vehicle.mileage,
          notes: `Rezerwacja online na dzień: ${booking.preferredDate}`
        }),
        paymentStatus: 'nieoplacone'
      });

      const updatedBooking = await repo.saveBooking({ ...booking, status: 'przyjete', convertedOrderId: order.id });
      await audit(req, 'BOOKING_CONVERTED', `Zamieniono rezerwację ${booking.customerName} w zlecenie ${order.orderNumber}`);
      return { customer, vehicle, order, booking: updatedBooking };
    });
    res.status(201).json(result);
  });

  // Customers CRUD
  router.get('/customers', async (_req, res) => res.json(await getRepo().listCustomers()));

  router.post('/customers', requireRole('admin', 'doradca'), async (req, res) => {
    const sanitized = sanitizeCustomerInput((req.body || {}) as Record<string, unknown>);
    const customer: Customer = {
      ...sanitized,
      id: `c-${crypto.randomUUID()}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    res.status(201).json(await getRepo().saveCustomer(customer));
  });

  router.patch('/customers/:id', requireRole('admin', 'doradca'), async (req, res) => {
    const repo = getRepo();
    const existing = found(await repo.getCustomer(param(req.params.id)), 'Klient nie istnieje.');
    const sanitized = sanitizeCustomerInput((req.body || {}) as Record<string, unknown>, existing);
    res.json(await repo.saveCustomer({ ...existing, ...sanitized, id: existing.id }));
  });

  router.delete('/customers/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const id = param(req.params.id);
    const [vehicles, orders] = await Promise.all([repo.listVehicles(), repo.listOrders()]);
    if (vehicles.some(v => v.customerId === id) || orders.some(o => o.customerId === id)) {
      res.status(409).json({ error: 'Nie można usunąć klienta, który ma przypisane pojazdy lub zlecenia.' });
      return;
    }
    await repo.deleteCustomer(id);
    await audit(req, 'CUSTOMER_DELETED', `Usunięto klienta ${id}`);
    res.json({ ok: true });
  });

  // Vehicles CRUD
  router.get('/vehicles', async (_req, res) => res.json(await getRepo().listVehicles()));

  router.post('/vehicles', requireRole('admin', 'doradca'), async (req, res) => {
    const sanitized = sanitizeVehicleInput((req.body || {}) as Record<string, unknown>);
    await assertCustomerExists(sanitized.customerId);
    const vehicle: Vehicle = { ...sanitized, id: `v-${crypto.randomUUID()}` };
    res.status(201).json(await getRepo().saveVehicle(vehicle));
  });

  router.patch('/vehicles/:id', requireRole('admin', 'doradca'), async (req, res) => {
    const repo = getRepo();
    const existing = found(await repo.getVehicle(param(req.params.id)), 'Pojazd nie istnieje.');
    const sanitized = sanitizeVehicleInput((req.body || {}) as Record<string, unknown>, existing);
    await assertCustomerExists(sanitized.customerId);
    res.json(await repo.saveVehicle({ ...existing, ...sanitized, id: existing.id }));
  });

  router.delete('/vehicles/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const id = param(req.params.id);
    if ((await repo.listOrders()).some(o => o.vehicleId === id)) {
      res.status(409).json({ error: 'Nie można usunąć pojazdu, który ma zlecenia naprawy.' });
      return;
    }
    await repo.deleteVehicle(id);
    // Bez pojazdu przypomnienia i wpisy książki serwisowej byłyby niewidocznymi sierotami
    for (const r of await repo.listReminders()) if (r.vehicleId === id) await repo.deleteReminder(r.id);
    for (const h of await repo.listVehicleHistory(id)) await repo.deleteVehicleHistory(h.id);
    await audit(req, 'VEHICLE_DELETED', `Usunięto pojazd ${id}`);
    res.json({ ok: true });
  });

  return router;
}
