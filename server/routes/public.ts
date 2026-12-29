import { Router, type RequestHandler } from 'express';
import { getRepo } from '../db/repo.js';
import { cleanDate, cleanNumber, cleanString, isValidEmail } from '../validation.js';
import { HttpError, found } from '../errors.js';
import { serialize } from '../services/orders.js';
import { param } from '../helpers.js';
import type { BookingRequest } from '../../src/types/workshop.js';

export function createPublicRouter(
  publicTrackLimiter: RequestHandler,
  publicBookingLimiter: RequestHandler
): Router {
  const router = Router();

  router.get('/workshop', async (_req, res) => {
    const repo = getRepo();
    const [s, bays, mechanics] = await Promise.all([
      repo.getSettings(),
      repo.listBays(),
      repo.listMechanics()
    ]);
    res.json({
      workshopName: s.workshopName,
      subtitle: s.subtitle,
      address: s.address,
      phone: s.phone,
      email: s.email,
      openingHours: s.openingHours,
      defaultHourlyRate: s.defaultHourlyRate,
      website: s.website,
      baysCount: bays.length,
      mechanicsCount: mechanics.length
    });
  });

  router.post('/bookings', publicBookingLimiter, async (req, res) => {
    const repo = getRepo();
    const body = (req.body || {}) as Record<string, unknown>;
    const customerName = cleanString(body.customerName, 120);
    const phone = cleanString(body.phone, 40);
    const vehicleMakeModel = cleanString(body.vehicleMakeModel, 120);
    const preferredDate = cleanDate(body.preferredDate);
    const serviceType = cleanString(body.serviceType, 100) || 'Przegląd / Diagnostyka';
    const notes = cleanString(body.notes, 1000);

    if (!customerName || !phone || !vehicleMakeModel || !preferredDate) {
      res.status(400).json({ error: 'Uzupełnij imię, telefon, markę/model pojazdu oraz preferowany termin.' });
      return;
    }
    const bookingEmail = cleanString(body.email, 160);
    if (bookingEmail && !isValidEmail(bookingEmail)) {
      res.status(400).json({ error: 'Podany adres e-mail jest niepoprawny.' });
      return;
    }
    if (!/^[+\d][\d\s()-]{5,}$/.test(phone)) {
      res.status(400).json({ error: 'Podaj poprawny numer telefonu.' });
      return;
    }

    const booking: BookingRequest = {
      id: `bk-${crypto.randomUUID()}`,
      customerName,
      phone,
      email: bookingEmail || undefined,
      vehicleMakeModel,
      plateNumber: cleanString(body.plateNumber, 24).toUpperCase() || undefined,
      preferredDate,
      serviceType,
      notes,
      status: 'nowe',
      createdAt: new Date().toISOString()
    };

    await repo.saveBooking(booking);
    await repo.logAudit({
      actorEmail: `public:${phone}`,
      actorRole: 'klient',
      action: 'BOOKING_CREATED',
      details: `Nowa rezerwacja online: ${customerName} (${vehicleMakeModel}, termin: ${preferredDate})`
    });

    res.status(201).json({
      ok: true,
      id: booking.id,
      message: 'Zgłoszenie zostało wysłane! Skontaktujemy się w celu potwierdzenia godziny.'
    });
  });

  router.get('/track/:code', publicTrackLimiter, async (req, res) => {
    const repo = getRepo();
    const code = cleanString(param(req.params.code), 40);
    if (!code) {
      res.status(400).json({ error: 'Nieprawidłowy kod śledzenia.' });
      return;
    }

    const order = found(await repo.getOrderByTrackingCode(code), 'Nie znaleziono zlecenia o podanym kodzie śledzenia.');

    const [vehicle, settings] = await Promise.all([
      repo.getVehicle(order.vehicleId),
      repo.getSettings()
    ]);

    res.json({
      orderNumber: order.orderNumber,
      trackingCode: order.trackingCode,
      status: order.status,
      description: order.description,
      customerIssues: order.customerIssues,
      diagnosis: order.diagnosis,
      workPerformed: order.workPerformed,
      recommendations: order.recommendations,
      estimatedCompletionDate: order.estimatedCompletionDate,
      completedDate: order.completedDate,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      paymentStatus: order.paymentStatus,
      customerApproved: Boolean(order.customerApproved),
      customerApprovedAt: order.customerApprovedAt,
      laborItems: order.laborItems.map(l => ({ id: l.id, description: l.description, hours: l.hours, total: l.total })),
      partItems: order.partItems.map(p => ({ id: p.id, name: p.name, quantity: p.quantity, total: p.total, status: p.status })),
      totalLabor: order.totalLabor,
      totalParts: order.totalParts,
      grandTotal: order.grandTotal,
      vehicle: vehicle
        ? {
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
            plateNumber: vehicle.plateNumber,
            mileage: order.inspection?.mileageIn || vehicle.mileage
          }
        : null,
      workshop: {
        workshopName: settings.workshopName,
        subtitle: settings.subtitle,
        address: settings.address,
        phone: settings.phone,
        email: settings.email,
        openingHours: settings.openingHours
      }
    });
  });

  router.post('/track/:code/approve', publicTrackLimiter, async (req, res) => {
    const repo = getRepo();
    const code = cleanString(param(req.params.code), 40);
    const seenTotal = cleanNumber((req.body as { grandTotal?: unknown } | undefined)?.grandTotal, 0, 1e9, -1);

    const approved = await serialize(async () => {
      const order = found(await repo.getOrderByTrackingCode(code), 'Nie znaleziono zlecenia.');
      if (order.customerApproved) return order;
      if (order.status === 'zakonczone') throw new HttpError(400, 'To zlecenie jest już zakończone.');
      if (order.grandTotal <= 0) throw new HttpError(400, 'Kosztorys nie został jeszcze wyceniony.');
      // Klient akceptuje dokładnie tę kwotę, którą widzi — nie późniejszą zmianę warsztatu
      if (seenTotal !== order.grandTotal) {
        throw new HttpError(409, 'Kosztorys zmienił się w międzyczasie. Odśwież stronę i sprawdź nową kwotę.');
      }
      const now = new Date().toISOString();
      const saved = await repo.saveOrder({ ...order, customerApproved: true, customerApprovedAt: now, updatedAt: now });
      await repo.logAudit({
        actorEmail: `klient:${order.orderNumber}`,
        actorRole: 'klient',
        action: 'ESTIMATE_APPROVED',
        details: `Zaakceptowano kosztorys zlecenia ${order.orderNumber} (${order.grandTotal} PLN)`
      });
      return saved;
    });
    res.json({ ok: true, customerApproved: true, customerApprovedAt: approved.customerApprovedAt });
  });

  return router;
}
