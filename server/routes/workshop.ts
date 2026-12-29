import { Router } from 'express';
import { getRepo } from '../db/repo.js';
import { requireRole, type AuthedRequest } from '../permissions.js';
import {
  cleanString,
  cleanNumber,
  sanitizeBayPatch,
  sanitizeMechanicInput,
  sanitizeInventoryInput,
  sanitizeSettingsInput
} from '../validation.js';
import { HttpError, found } from '../errors.js';
import { serialize } from '../services/orders.js';
import { audit, param } from '../helpers.js';
import type { InventoryItem, Mechanic, RepairBay } from '../../src/types/workshop.js';

const BAY_TYPES: RepairBay['type'][] = [
  'podnosnik_kolumnowy',
  'podnosnik_nozycowy',
  'diagnostyka',
  'geometria',
  'elektryka'
];

export function createWorkshopRouter(): Router {
  const router = Router();

  // Settings
  router.get('/settings', async (_req, res) => res.json(await getRepo().getSettings()));

  router.put('/settings', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const current = await repo.getSettings();
    const next = sanitizeSettingsInput((req.body || {}) as Record<string, unknown>, current);
    await audit(req, 'SETTINGS_UPDATED', 'Zmieniono ustawienia warsztatu');
    res.json(await repo.saveSettings(next));
  });

  // Mechanics CRUD
  router.get('/mechanics', async (_req, res) => res.json(await getRepo().listMechanics()));

  router.post('/mechanics', requireRole('admin', 'doradca'), async (req, res) => {
    const sanitized = sanitizeMechanicInput((req.body || {}) as Record<string, unknown>);
    const mechanic: Mechanic = { ...sanitized, id: `m-${crypto.randomUUID()}` };
    res.status(201).json(await getRepo().saveMechanic(mechanic));
  });

  router.patch('/mechanics/:id', requireRole('admin', 'doradca'), async (req, res) => {
    const repo = getRepo();
    const id = param(req.params.id);
    const existing = (await repo.listMechanics()).find(m => m.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Mechanik nie istnieje.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sanitized = sanitizeMechanicInput({ ...existing, ...body });
    res.json(await repo.saveMechanic({ ...sanitized, id }));
  });

  router.delete('/mechanics/:id', requireRole('admin'), async (req, res) => {
    await getRepo().deleteMechanic(param(req.params.id));
    res.json({ ok: true });
  });

  // Bays CRUD
  router.get('/bays', async (_req, res) => res.json(await getRepo().listBays()));

  router.patch('/bays/:id', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
    const repo = getRepo();
    // W kolejce ze zleceniami: równoległe przypisanie auta nie może zostać nadpisane starym stanem
    const saved = await serialize(async () => {
      const existing = found(await repo.getBay(param(req.params.id)), 'Stanowisko nie istnieje.');
      return repo.saveBay(sanitizeBayPatch((req.body || {}) as Record<string, unknown>, existing));
    });
    res.json(saved);
  });

  router.post('/bays', requireRole('admin'), async (req: AuthedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = cleanString(body.name, 100);
    if (!name) {
      res.status(400).json({ error: 'Podaj nazwę stanowiska.' });
      return;
    }
    const type = BAY_TYPES.includes(body.type as RepairBay['type'])
      ? (body.type as RepairBay['type'])
      : 'podnosnik_kolumnowy';
    const bay = await getRepo().saveBay({ id: `bay-${crypto.randomUUID()}`, name, type, status: 'wolne' });
    await audit(req, 'BAY_CREATED', `Dodano stanowisko ${name}`);
    res.status(201).json(bay);
  });

  router.delete('/bays/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const id = param(req.params.id);
    const bay = found(await repo.getBay(id), 'Stanowisko nie istnieje.');
    const inUse = (await repo.listOrders()).some(o => o.repairBayId === id && o.status !== 'zakonczone');
    if (bay.currentOrderId || inUse) {
      res.status(409).json({ error: 'Na stanowisku jest auto. Najpierw zakończ lub przenieś zlecenie.' });
      return;
    }
    await repo.deleteBay(id);
    await audit(req, 'BAY_DELETED', `Usunięto stanowisko ${bay.name}`);
    res.json({ ok: true });
  });

  // Inventory CRUD
  router.get('/inventory', async (_req, res) => res.json(await getRepo().listInventory()));

  router.post('/inventory', requireRole('admin', 'doradca'), async (req, res) => {
    const sanitized = sanitizeInventoryInput((req.body || {}) as Record<string, unknown>);
    const item: InventoryItem = { ...sanitized, id: `part-${crypto.randomUUID()}` };
    res.status(201).json(await getRepo().saveInventoryItem(item));
  });

  router.patch('/inventory/:id', requireRole('admin', 'doradca'), async (req, res) => {
    const repo = getRepo();
    const saved = await serialize(async () => {
      const existing = found(await repo.getInventoryItem(param(req.params.id)), 'Część nie istnieje.');
      const sanitized = sanitizeInventoryInput((req.body || {}) as Record<string, unknown>, existing);
      return repo.saveInventoryItem({ ...existing, ...sanitized, id: existing.id });
    });
    res.json(saved);
  });

  router.post('/inventory/:id/adjust', requireRole('admin', 'doradca', 'mechanik'), async (req, res) => {
    const repo = getRepo();
    const delta = Math.round(cleanNumber((req.body as { delta?: unknown })?.delta, -10_000, 10_000, 0));
    const saved = await serialize(async () => {
      const existing = found(await repo.getInventoryItem(param(req.params.id)), 'Część nie istnieje.');
      return repo.saveInventoryItem({ ...existing, stockQuantity: Math.max(0, existing.stockQuantity + delta) });
    });
    res.json(saved);
  });

  router.delete('/inventory/:id', requireRole('admin', 'doradca'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const existing = found(await repo.getInventoryItem(param(req.params.id)), 'Część nie istnieje.');
    const inUse = (await repo.listOrders()).find(
      o => o.status !== 'zakonczone' && o.partItems.some(p => p.partId === existing.id)
    );
    if (inUse) throw new HttpError(409, `Część jest użyta w otwartym zleceniu ${inUse.orderNumber}.`);
    await repo.deleteInventoryItem(existing.id);
    await audit(req, 'PART_DELETED', `Usunięto część ${existing.sku} (${existing.name})`);
    res.json({ ok: true });
  });

  return router;
}
