import { Router } from 'express';
import { getRepo } from '../db/repo.js';
import { requireRole, type AuthedRequest } from '../permissions.js';
import { HttpError, ValidationError, found } from '../errors.js';
import { cleanString, round2, sanitizeInspection, sanitizeOrderPatch } from '../validation.js';
import { audit, param, parseImageDataUrl } from '../helpers.js';
import {
  assertBayAvailable,
  assertStockAvailable,
  createOrder,
  orderTotals,
  recordInServiceBook,
  serialize,
  syncBays,
  syncStock
} from '../services/orders.js';
import type { RepairOrder } from '../../src/types/workshop.js';

const MAX_PHOTOS_PER_ORDER = 30;

export function createOrdersRouter(): Router {
  const router = Router();

  router.get('/orders', async (_req, res) => res.json(await getRepo().listOrders()));

  router.post('/orders', requireRole('admin', 'doradca'), async (req, res) => {
    const repo = getRepo();
    const body = (req.body || {}) as Record<string, unknown>;
    const [customer, vehicle] = await Promise.all([
      repo.getCustomer(cleanString(body.customerId, 80)),
      repo.getVehicle(cleanString(body.vehicleId, 80))
    ]);
    if (!customer || !vehicle) throw new ValidationError('Wybrany klient lub pojazd nie istnieje.');
    if (vehicle.customerId !== customer.id) throw new ValidationError('Ten pojazd należy do innego klienta.');

    const { completedDate: _ignored, ...patch } = sanitizeOrderPatch(body);
    const { order, inventory } = await serialize(() =>
      createOrder({
        ...patch,
        customerId: customer.id,
        vehicleId: vehicle.id,
        status: patch.status ?? 'nowe',
        priority: patch.priority ?? 'normalny',
        description: patch.description || 'Przegląd i diagnostyka pojazdu',
        customerIssues: patch.customerIssues ?? [],
        laborItems: patch.laborItems ?? [],
        partItems: patch.partItems ?? [],
        inspection: patch.inspection ?? sanitizeInspection({ mileageIn: vehicle.mileage }),
        paymentStatus: patch.paymentStatus ?? 'nieoplacone'
      })
    );
    res.status(201).json({ order, bays: await repo.listBays(), inventory });
  });

  router.patch('/orders/:id', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const result = await serialize(async () => {
      const existing = found(await repo.getOrder(param(req.params.id)), 'Zlecenie nie istnieje.');
      const patch = sanitizeOrderPatch((req.body || {}) as Record<string, unknown>, existing);
      if (req.user!.role === 'mechanik') {
        // Rozliczenia z klientem należą do doradcy / administratora
        delete patch.paymentStatus;
        delete patch.paymentMethod;
      }

      const merged = { ...existing, ...patch };
      const now = new Date().toISOString();
      const order: RepairOrder = {
        ...merged,
        ...orderTotals(merged.laborItems, merged.partItems),
        completedDate: merged.status === 'zakonczone' ? merged.completedDate || now : undefined,
        updatedAt: now
      };

      if (order.status === 'zakonczone' && order.activeTimer) {
        throw new HttpError(409, 'Najpierw zatrzymaj licznik czasu pracy, potem zakończ zlecenie.');
      }
      // Zmiana kwoty po akceptacji klienta unieważnia akceptację — klient musi zatwierdzić nowy kosztorys.
      if (existing.customerApproved && order.grandTotal !== existing.grandTotal) {
        order.customerApproved = false;
        order.customerApprovedAt = undefined;
      }
      // Wznowienie wydanego zlecenia: jeśli dawne stanowisko jest już zajęte, auto czeka na parkingu.
      const reopened = existing.status === 'zakonczone' && order.status !== 'zakonczone';
      if (reopened && order.repairBayId && !patch.repairBayId) {
        const bay = await repo.getBay(order.repairBayId);
        if (bay?.status !== 'wolne') order.repairBayId = undefined;
      }

      await assertStockAvailable(existing.partItems, order.partItems);
      await assertBayAvailable(existing, order);

      await repo.saveOrder(order);
      await syncBays(existing, order);
      const inventory = await syncStock(existing.partItems, order.partItems);
      const serviceBook = await recordInServiceBook(order);

      if (order.paymentStatus !== existing.paymentStatus) {
        await audit(
          req,
          'PAYMENT_STATUS',
          `Zlecenie ${order.orderNumber}: płatność ${existing.paymentStatus} → ${order.paymentStatus}`
        );
      }
      return { order, inventory, ...serviceBook };
    });
    res.json({ ...result, bays: await repo.listBays() });
  });

  // Zdjęcia z protokołu przyjęcia
  router.get('/orders/:id/photos', async (req, res) => {
    res.json(await getRepo().listOrderPhotos(param(req.params.id)));
  });

  router.post('/orders/:id/photos', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const orderId = param(req.params.id);
    if (!(await repo.getOrder(orderId))) {
      res.status(404).json({ error: 'Zlecenie nie istnieje.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const image = parseImageDataUrl(body.image, 2_500_000);
    const thumb = parseImageDataUrl(body.thumb, 120_000);
    if (!image || !thumb) {
      res.status(400).json({ error: 'Nieprawidłowy lub zbyt duży plik zdjęcia (JPEG/PNG/WebP).' });
      return;
    }
    if ((await repo.listOrderPhotos(orderId)).length >= MAX_PHOTOS_PER_ORDER) {
      res.status(400).json({ error: `Maksymalnie ${MAX_PHOTOS_PER_ORDER} zdjęć na zlecenie.` });
      return;
    }
    const photo = await repo.saveOrderPhoto({
      id: `ph-${crypto.randomUUID()}`,
      orderId,
      thumb,
      image,
      caption: cleanString(body.caption, 200) || undefined,
      uploadedBy: req.user!.name,
      createdAt: new Date().toISOString()
    });
    res.status(201).json(photo);
  });

  router.get('/photos/:id', async (req, res) => {
    const photo = await getRepo().getOrderPhotoFull(param(req.params.id));
    if (!photo) {
      res.status(404).json({ error: 'Zdjęcie nie istnieje.' });
      return;
    }
    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(photo.image);
    if (!m) {
      res.status(500).json({ error: 'Uszkodzone zdjęcie.' });
      return;
    }
    res.setHeader('Content-Type', m[1]);
    res.setHeader('Cache-Control', 'private, no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(m[2], 'base64'));
  });

  router.delete('/photos/:id', requireRole('admin', 'doradca'), async (req, res) => {
    await getRepo().deleteOrderPhoto(param(req.params.id));
    res.json({ ok: true });
  });

  // Licznik czasu pracy: start / stop
  router.post('/orders/:id/timer/start', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const order = await serialize(async () => {
      const existing = found(await repo.getOrder(param(req.params.id)), 'Zlecenie nie istnieje.');
      if (existing.status === 'zakonczone') throw new HttpError(400, 'Zlecenie jest zakończone.');
      if (existing.activeTimer) throw new HttpError(409, `Licznik już działa (${existing.activeTimer.userName}).`);
      const now = new Date().toISOString();
      return repo.saveOrder({
        ...existing,
        activeTimer: { startedAt: now, userName: req.user!.name },
        updatedAt: now
      });
    });
    res.json({ order });
  });

  router.post('/orders/:id/timer/stop', requireRole('admin', 'doradca', 'mechanik'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const result = await serialize(async () => {
      const existing = found(await repo.getOrder(param(req.params.id)), 'Zlecenie nie istnieje.');
      const timer = existing.activeTimer;
      if (!timer) throw new HttpError(409, 'Licznik nie jest uruchomiony.');

      const { defaultHourlyRate: rate } = await repo.getSettings();
      const endedAt = new Date();
      const elapsedMs = Math.max(0, endedAt.getTime() - new Date(timer.startedAt).getTime());
      const hours = Math.max(0.1, Math.ceil(elapsedMs / 360_000) / 10); // dokładność 0,1 rbh, w górę
      const laborItems = [
        ...existing.laborItems,
        {
          id: `l-${crypto.randomUUID()}`,
          description: `Czas pracy (${timer.userName})`,
          hours,
          ratePerHour: rate,
          total: round2(hours * rate)
        }
      ];
      const totals = orderTotals(laborItems, existing.partItems);
      const stillApproved = Boolean(existing.customerApproved) && totals.grandTotal === existing.grandTotal;
      const order = await repo.saveOrder({
        ...existing,
        ...totals,
        laborItems,
        activeTimer: undefined,
        workSessions: [
          ...(existing.workSessions ?? []),
          { id: `ws-${crypto.randomUUID()}`, ...timer, endedAt: endedAt.toISOString(), hours }
        ],
        customerApproved: stillApproved,
        customerApprovedAt: stillApproved ? existing.customerApprovedAt : undefined,
        updatedAt: endedAt.toISOString()
      });
      return { order, hours };
    });
    res.json(result);
  });

  router.delete('/orders/:id', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const inventory = await serialize(async () => {
      const existing = found(await repo.getOrder(param(req.params.id)), 'Zlecenie nie istnieje.');
      await repo.deleteOrder(existing.id);
      await repo.deleteOrderPhotosByOrder(existing.id);
      await syncBays(existing, undefined);
      await audit(req, 'ORDER_DELETED', `Usunięto zlecenie ${existing.orderNumber}`);
      // Części z wydanego auta fizycznie opuściły warsztat, więc nie wracają na stan
      return existing.status === 'zakonczone' ? [] : syncStock(existing.partItems, []);
    });
    res.json({ ok: true, bays: await repo.listBays(), inventory });
  });

  return router;
}
