import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

process.env.DATABASE_PATH = ':memory:';
process.env.NODE_ENV = 'development';
process.env.BACKUP_DISABLED = 'true';

import { initDatabase, closeDatabase } from '../db/index.js';
import { createApp } from '../app.js';
import { CSRF_HEADER_VALUE } from '../auth.js';

describe('MotoDesk API integration tests', () => {
  let server: Server;
  let baseUrl = '';
  let authCookie = '';

  before(async () => {
    await initDatabase();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeDatabase();
  });

  it('GET /api/health returns ok status', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = (await res.json()) as { status: string; service: string };
    assert.equal(data.status, 'ok');
    assert.equal(data.service, 'MotoDesk API');
  });

  it('rejects POST mutations without CSRF header', async () => {
    const res = await fetch(`${baseUrl}/api/public/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(res.status, 403);
  });

  it('creates public online booking with valid payload', async () => {
    const res = await fetch(`${baseUrl}/api/public/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': CSRF_HEADER_VALUE
      },
      body: JSON.stringify({
        customerName: 'Jan Testowy',
        phone: '+48 600 111 222',
        email: 'jan@test.pl',
        vehicleMakeModel: 'Skoda Octavia 2.0 TDI',
        plateNumber: 'KR 12345',
        preferredDate: '2027-01-15',
        serviceType: 'Przegląd olejowy / Okresowy'
      })
    });
    assert.equal(res.status, 201);
    const data = (await res.json()) as { ok: boolean; id: string };
    assert.equal(data.ok, true);
    assert.ok(data.id.startsWith('bk-'));
  });

  it('blocks protected endpoints when unauthenticated', async () => {
    const res = await fetch(`${baseUrl}/api/bootstrap`);
    assert.equal(res.status, 401);
  });

  it('logs in as dev admin and accesses /api/auth/me and /api/bootstrap', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': CSRF_HEADER_VALUE
      },
      body: JSON.stringify({ email: 'admin@motodesk.pl', password: 'admin123' })
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie') || '';
    authCookie = setCookie.split(';')[0];
    assert.ok(authCookie.startsWith('motodesk_token='));

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: authCookie }
    });
    assert.equal(meRes.status, 200);
    const meData = (await meRes.json()) as { user: { email: string; role: string } };
    assert.equal(meData.user.email, 'admin@motodesk.pl');
    assert.equal(meData.user.role, 'admin');

    const bootRes = await fetch(`${baseUrl}/api/bootstrap`, {
      headers: { Cookie: authCookie }
    });
    assert.equal(bootRes.status, 200);
    const boot = (await bootRes.json()) as { orders: unknown[]; customers: unknown[] };
    assert.ok(boot.orders.length > 0);
    assert.ok(boot.customers.length > 0);
  });

  it('supports public order tracking and online estimate approval', async () => {
    const trackRes = await fetch(`${baseUrl}/api/public/track/VW-7890X`);
    assert.equal(trackRes.status, 200);
    const tracked = (await trackRes.json()) as { trackingCode: string; customerApproved: boolean; grandTotal: number };
    assert.equal(tracked.trackingCode, 'VW-7890X');
    assert.equal(tracked.customerApproved, false);

    const approveRes = await fetch(`${baseUrl}/api/public/track/VW-7890X/approve`, {
      method: 'POST',
      headers: { 'X-Requested-With': CSRF_HEADER_VALUE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ grandTotal: tracked.grandTotal })
    });
    assert.equal(approveRes.status, 200);
    const approved = (await approveRes.json()) as { ok: boolean; customerApproved: boolean };
    assert.equal(approved.ok, true);
    assert.equal(approved.customerApproved, true);
  });

  it('deducts inventory stock on order creation, logs vehicle history on gotowe, and restores stock on delete', async () => {
    const authHeaders = {
      'Content-Type': 'application/json',
      'X-Requested-With': CSRF_HEADER_VALUE,
      Cookie: authCookie
    };

    // Check current stock of part1
    const invBeforeRes = await fetch(`${baseUrl}/api/inventory`, { headers: { Cookie: authCookie } });
    const invBefore = (await invBeforeRes.json()) as Array<{ id: string; stockQuantity: number }>;
    const part1Before = invBefore.find(i => i.id === 'part1')!;
    assert.ok(part1Before.stockQuantity >= 2);

    // Create order consuming 2 units of part1
    const createRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        customerId: 'c1',
        vehicleId: 'v1',
        description: 'Testowa wymiana oleju',
        partItems: [{ partId: 'part1', name: 'Olej test', quantity: 2, unitPrice: 220, status: 'magazyn' }]
      })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as {
      order: { id: string; totalParts: number };
      inventory: Array<{ id: string; stockQuantity: number }>;
    };
    assert.equal(created.order.totalParts, 440);
    assert.equal(created.inventory[0].stockQuantity, part1Before.stockQuantity - 2);

    // Start & stop work timer
    const startRes = await fetch(`${baseUrl}/api/orders/${created.order.id}/timer/start`, {
      method: 'POST',
      headers: authHeaders
    });
    assert.equal(startRes.status, 200);

    const stopRes = await fetch(`${baseUrl}/api/orders/${created.order.id}/timer/stop`, {
      method: 'POST',
      headers: authHeaders
    });
    assert.equal(stopRes.status, 200);
    const stopped = (await stopRes.json()) as { order: { laborItems: unknown[]; totalLabor: number }; hours: number };
    assert.equal(stopped.order.laborItems.length, 1);
    assert.ok(stopped.order.totalLabor > 0);

    // Mark as 'gotowe' -> creates vehicle history entry automatically
    const patchRes = await fetch(`${baseUrl}/api/orders/${created.order.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: 'gotowe' })
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as { historyEntry?: { orderId?: string } };
    assert.equal(patched.historyEntry?.orderId, created.order.id);

    // Delete unfinished ('gotowe') order -> restores 2 units to inventory
    const delRes = await fetch(`${baseUrl}/api/orders/${created.order.id}`, {
      method: 'DELETE',
      headers: authHeaders
    });
    assert.equal(delRes.status, 200);
    const deleted = (await delRes.json()) as { inventory: Array<{ id: string; stockQuantity: number }> };
    assert.equal(deleted.inventory[0].stockQuantity, part1Before.stockQuantity);
  });

  it('enforces role-based permissions for mechanik accounts', async () => {
    const adminHeaders = {
      'Content-Type': 'application/json',
      'X-Requested-With': CSRF_HEADER_VALUE,
      Cookie: authCookie
    };

    const createMechRes = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        name: 'Jan Mechanik',
        email: 'mechanik@motodesk.pl',
        password: 'Password123',
        role: 'mechanik'
      })
    });
    assert.equal(createMechRes.status, 201);

    const mechLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': CSRF_HEADER_VALUE
      },
      body: JSON.stringify({ email: 'mechanik@motodesk.pl', password: 'Password123' })
    });
    assert.equal(mechLoginRes.status, 200);
    const mechCookie = (mechLoginRes.headers.get('set-cookie') || '').split(';')[0];
    const mechHeaders = {
      'Content-Type': 'application/json',
      'X-Requested-With': CSRF_HEADER_VALUE,
      Cookie: mechCookie
    };

    // Mechanic cannot list users or create orders
    const usersRes = await fetch(`${baseUrl}/api/users`, { headers: { Cookie: mechCookie } });
    assert.equal(usersRes.status, 403);

    const createOrdRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: mechHeaders,
      body: JSON.stringify({ customerId: 'c1', vehicleId: 'v1' })
    });
    assert.equal(createOrdRes.status, 403);

    // Mechanic PATCH on order strips paymentStatus changes
    const patchRes = await fetch(`${baseUrl}/api/orders/ord-101`, {
      method: 'PATCH',
      headers: mechHeaders,
      body: JSON.stringify({ paymentStatus: 'oplacone', diagnosis: 'Zaktualizowana diagnoza mechanika' })
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as { order: { paymentStatus: string; diagnosis?: string } };
    assert.equal(patched.order.paymentStatus, 'nieoplacone');
    assert.equal(patched.order.diagnosis, 'Zaktualizowana diagnoza mechanika');
  });
});
