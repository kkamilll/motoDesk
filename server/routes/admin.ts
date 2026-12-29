import crypto from 'node:crypto';
import { Router } from 'express';
import { getRepo } from '../db/index.js';
import { createBackup, listBackups, resolveBackupPath } from '../backups.js';
import { hashPassword, validatePasswordStrength } from '../auth.js';
import { DEMO_RESET_ENABLED } from '../config.js';
import { requireRole, type AuthedRequest } from '../permissions.js';
import { buildExportPayload } from '../services/exportData.js';
import { cleanString, isValidEmail, isValidRole } from '../validation.js';
import { importBackup, parseBackup } from '../services/importData.js';
import { serialize } from '../services/orders.js';
import { loadDemoData } from '../db/demoData.js';
import { ValidationError } from '../errors.js';
import { audit, param } from '../helpers.js';

export function createAdminRouter(): Router {
  const router = Router();

  router.get('/audit-logs', requireRole('admin'), async (_req, res) => {
    res.json(await getRepo().listAuditLogs(40));
  });

  router.get('/users', requireRole('admin'), async (_req, res) => {
    res.json(await getRepo().listUsers());
  });

  router.post('/users', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const { name, email, password, role } = (req.body ?? {}) as {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
    };
    const cleanName = cleanString(name, 120);
    if (!cleanName || !isValidEmail(email)) {
      res.status(400).json({ error: 'Podaj poprawne imię i adres e-mail.' });
      return;
    }
    const passError = validatePasswordStrength(password || '');
    if (passError) {
      res.status(400).json({ error: passError });
      return;
    }
    if (await repo.findUserByEmail(email.trim())) {
      res.status(409).json({ error: 'Użytkownik o tym e-mailu już istnieje.' });
      return;
    }

    const created = await repo.createUser({
      id: `u-${crypto.randomUUID()}`,
      name: cleanName,
      email: email.trim().toLowerCase(),
      passwordHash: hashPassword(password!),
      role: isValidRole(role) ? role : 'doradca',
      createdAt: new Date().toISOString()
    });
    await audit(req, 'USER_CREATED', `Utworzono konto ${created.email} (${created.role})`);
    res.status(201).json(created);
  });

  router.patch('/users/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const id = param(req.params.id);
    const target = await repo.findUserById(id);
    if (!target) {
      res.status(404).json({ error: 'Konto nie istnieje.' });
      return;
    }
    const { password, role } = (req.body || {}) as { password?: string; role?: string };
    if (password !== undefined) {
      const passError = validatePasswordStrength(password);
      if (passError) throw new ValidationError(passError);
    }
    if (role !== undefined && !isValidRole(role)) throw new ValidationError('Nieprawidłowa rola.');
    if (role !== undefined && role !== 'admin' && id === req.user!.userId) {
      throw new ValidationError('Nie możesz odebrać uprawnień administratora samemu sobie.');
    }

    if (password !== undefined) {
      await repo.updateUserPassword(id, hashPassword(password));
      await audit(req, 'USER_PASSWORD_RESET', `Zresetowano hasło konta ${target.email}`);
    }
    if (isValidRole(role) && role !== target.role) {
      await repo.updateUserRole(id, role);
      await audit(req, 'USER_ROLE_CHANGED', `Konto ${target.email}: ${target.role} → ${role}`);
    }
    const updated = await repo.findUserById(id);
    res.json({
      id: updated!.id,
      name: updated!.name,
      email: updated!.email,
      role: updated!.role,
      createdAt: updated!.created_at
    });
  });

  router.delete('/users/:id', requireRole('admin'), async (req: AuthedRequest, res) => {
    const id = param(req.params.id);
    if (id === req.user!.userId) {
      res.status(400).json({ error: 'Nie możesz usunąć aktualnie zalogowanego konta.' });
      return;
    }
    const target = await getRepo().findUserById(id);
    await getRepo().deleteUser(id);
    if (target) await audit(req, 'USER_DELETED', `Usunięto konto ${target.email}`);
    res.json({ ok: true });
  });

  router.get('/export', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    await audit(req, 'DATA_EXPORTED', 'Wyeksportowano pełną kopię zapasową bazy JSON');
    res.json(await buildExportPayload(repo));
  });

  router.get('/backups', requireRole('admin'), (_req, res) => {
    res.json(listBackups());
  });

  router.post('/backups', requireRole('admin'), async (req: AuthedRequest, res) => {
    const info = await createBackup(getRepo(), 'reczna');
    await audit(req, 'BACKUP_CREATED', `Utworzono kopię ${info.name}`);
    res.status(201).json(info);
  });

  router.get('/backups/:name', requireRole('admin'), async (req: AuthedRequest, res) => {
    const name = param(req.params.name);
    const full = resolveBackupPath(name);
    if (!full) {
      res.status(404).json({ error: 'Kopia nie istnieje.' });
      return;
    }
    await audit(req, 'BACKUP_DOWNLOADED', `Pobrano kopię ${name}`);
    res.download(full, name);
  });

  router.post('/import', requireRole('admin'), async (req: AuthedRequest, res) => {
    const repo = getRepo();
    const data = (req.body || {}) as Record<string, unknown>;
    const { orders, customers } = parseBackup(data); // odrzuca zły plik, zanim powstanie kopia i zacznie się zapis
    await createBackup(repo, 'przed-importem');
    await serialize(() => importBackup(repo, data));
    await audit(req, 'DATA_IMPORTED', `Zaimportowano kopię zapasową (${orders.length} zleceń, ${customers.length} klientów)`);

    res.json(await buildExportPayload(repo));
  });

  router.post('/reset-demo', requireRole('admin'), async (req: AuthedRequest, res) => {
    if (!DEMO_RESET_ENABLED) {
      res.status(403).json({ error: 'Reset danych demonstracyjnych jest wyłączony w środowisku produkcyjnym.' });
      return;
    }
    const repo = getRepo();
    await createBackup(repo, 'przed-resetem');
    await serialize(() => loadDemoData(repo));
    await audit(req, 'DEMO_RESET', 'Przywrócono dane demonstracyjne');
    res.json(await buildExportPayload(repo));
  });

  return router;
}
