import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'motodesk-test-'));
process.env.DATABASE_PATH = ':memory:';
process.env.NODE_ENV = 'development';
process.env.BACKUP_DISABLED = 'true';
process.env.BACKUP_DIR = backupDir;

import { initDatabase, closeDatabase, getRepo } from '../db/index.js';
import { createApp } from '../app.js';
import { CSRF_HEADER_VALUE, hashPassword } from '../auth.js';
import type { InventoryItem, RepairBay, RepairOrder } from '../../src/types/workshop.js';

describe('Bezpieczeństwo i spójność danych', () => {
  let server: Server;
  let baseUrl = '';
  let cookie = '';

  type Reply<T> = { status: number; headers: Headers; data: T };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function api<T = any>(method: string, url: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply<T>> {
    const res = await fetch(`${baseUrl}/api${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': CSRF_HEADER_VALUE, Cookie: cookie, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: res.status, headers: res.headers, data: (await res.json().catch(() => null)) as T };
  }
  const login = (email: string, password: string, headers = {}) =>
    api('POST', '/auth/login', { email, password }, { Cookie: '', ...headers });
  const newOrder = (extra: object = {}) =>
    api<{ order: RepairOrder; error?: string }>('POST', '/orders', { customerId: 'c1', vehicleId: 'v1', description: 'Test', ...extra });

  before(async () => {
    await initDatabase();
    await new Promise<void>(resolve => {
      server = createApp().listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const res = await login('admin@motodesk.pl', 'admin123');
    cookie = (res.headers.get('set-cookie') || '').split(';')[0];
    assert.match(res.headers.get('set-cookie') || '', /HttpOnly.*SameSite=Strict/);
  });

  after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await closeDatabase();
    fs.rmSync(backupDir, { recursive: true, force: true });
  });

  it('zabrania zapisywania odpowiedzi API w pamięci podręcznej', async () => {
    assert.equal((await api('GET', '/customers')).headers.get('cache-control'), 'no-store');
  });

  it('blokuje zgadywanie hasła tylko dla atakującego adresu, nie dla właściciela konta', async () => {
    await getRepo().createUser({
      id: 'u-target', name: 'Cel', email: 'cel@motodesk.pl', passwordHash: hashPassword('Dobre-haslo-1'), role: 'mechanik',
      createdAt: new Date().toISOString()
    });
    const attacker = { 'X-Forwarded-For': '203.0.113.7' };
    for (let i = 0; i < 6; i++) assert.equal((await login('cel@motodesk.pl', `zle-${i}`, attacker)).status, 401);
    assert.equal((await login('cel@motodesk.pl', 'Dobre-haslo-1', attacker)).status, 429);
    assert.equal((await login('cel@motodesk.pl', 'Dobre-haslo-1', { 'X-Forwarded-For': '198.51.100.2' })).status, 200);
  });

  it('odrzuca obiekty podstawione w miejsce tekstu przy logowaniu', async () => {
    assert.equal((await api('POST', '/auth/login', { email: { $gt: '' }, password: { $gt: '' } }, { Cookie: '' })).status, 400);
  });

  it('nie wpuszcza niezalogowanych do importu, eksportu i kopii', async () => {
    for (const [method, url] of [['POST', '/import'], ['GET', '/export'], ['GET', '/backups'], ['GET', '/orders/ord-101/photos']]) {
      assert.equal((await api(method, url, method === 'POST' ? {} : undefined, { Cookie: '' })).status, 401, url);
    }
  });

  it('nie pozwala wyjść poza katalog kopii zapasowych', async () => {
    assert.equal((await api('GET', '/backups/..%2F..%2Fpackage.json')).status, 404);
  });

  it('odrzuca rezerwację z niepoprawną datą', async () => {
    const res = await api('POST', '/public/bookings', {
      customerName: 'X', phone: '600100200', vehicleMakeModel: 'Audi A4', preferredDate: 'kiedyś'
    });
    assert.equal(res.status, 400);
  });

  it('nie akceptuje kosztorysu na inną kwotę niż widział klient', async () => {
    const { order } = (await newOrder({ laborItems: [{ description: 'Praca', hours: 1, ratePerHour: 200 }] })).data;
    assert.equal((await api('POST', `/public/track/${order.trackingCode}/approve`, { grandTotal: 100 })).status, 409);
    assert.equal((await api('POST', `/public/track/${order.trackingCode}/approve`, {})).status, 409);
    assert.equal((await api('POST', `/public/track/${order.trackingCode}/approve`, { grandTotal: 200 })).status, 200);
    const patched = await api<{ order: RepairOrder }>('PATCH', `/orders/${order.id}`, {
      laborItems: [{ description: 'Praca', hours: 2, ratePerHour: 200 }]
    });
    assert.equal(patched.data.order.customerApproved, false);
  });

  it('nadaje unikalne numery zleceniom tworzonym równolegle', async () => {
    const created = await Promise.all(Array.from({ length: 8 }, () => newOrder()));
    assert.equal(new Set(created.map(r => r.data.order.orderNumber)).size, 8);
  });

  it('nie wydaje części, których nie ma w magazynie', async () => {
    const part = (await api<InventoryItem[]>('GET', '/inventory')).data[0];
    const partItems = [{ partId: part.id, name: part.name, quantity: part.stockQuantity + 1, unitPrice: 1 }];
    assert.equal((await newOrder({ partItems })).status, 409);
    const after = (await api<InventoryItem[]>('GET', '/inventory')).data.find(i => i.id === part.id)!;
    assert.equal(after.stockQuantity, part.stockQuantity);
  });

  it('blokuje usunięcie części użytej w otwartym zleceniu', async () => {
    const item = (await api<InventoryItem>('POST', '/inventory', { sku: 'T-1', name: 'Część testowa', stockQuantity: 3 })).data;
    const { order } = (await newOrder({ partItems: [{ partId: item.id, name: item.name, quantity: 1, unitPrice: 1 }] })).data;
    assert.equal((await api('DELETE', `/inventory/${item.id}`)).status, 409);
    await api('DELETE', `/orders/${order.id}`);
    assert.equal((await api('DELETE', `/inventory/${item.id}`)).status, 200);
  });

  it('pilnuje zajętości stanowisk', async () => {
    const bay = (await api<RepairBay>('POST', '/bays', { name: 'Stanowisko testowe' })).data;
    const occupant = async () => (await api<RepairBay[]>('GET', '/bays')).data.find(b => b.id === bay.id)!.currentOrderId;
    const first = (await newOrder({ repairBayId: bay.id })).data.order;
    assert.equal(await occupant(), first.id);
    assert.equal((await newOrder({ repairBayId: bay.id })).status, 409);

    const cleared = await api<{ order: RepairOrder }>('PATCH', `/orders/${first.id}`, { repairBayId: '' });
    assert.equal(cleared.data.order.repairBayId, undefined);
    assert.equal(await occupant(), undefined);

    const second = (await newOrder({ repairBayId: bay.id })).data.order;
    await api('PATCH', `/orders/${second.id}`, { status: 'zakonczone' });
    assert.equal(await occupant(), undefined);
  });

  it('zamienia rezerwację w zlecenie tylko raz i rozpoznaje stałego klienta', async () => {
    const known = (await api('GET', '/customers')).data.find((c: { id: string }) => c.id === 'c1');
    const booking = (
      await api('POST', '/public/bookings', {
        customerName: 'Stały Klient', phone: known.phone, vehicleMakeModel: 'Audi A4', preferredDate: '2030-01-10'
      })
    ).data;
    const first = await api('POST', `/bookings/${booking.id}/convert`);
    assert.equal(first.status, 201);
    assert.equal(first.data.customer.id, 'c1');
    assert.equal((await api('POST', `/bookings/${booking.id}/convert`)).status, 409);
  });

  it('odtwarza eksport bez utraty danych i odrzuca uszkodzony plik w całości', async () => {
    const { exportedAt: _before, ...before } = (await api('GET', '/export')).data;
    const imported = await api('POST', '/import', before);
    assert.equal(imported.status, 200);
    const { exportedAt: _after, ...after } = imported.data;
    assert.deepEqual(after, before);

    const broken = {
      customers: [{ id: 'c-nowy', name: 'Nowy', phone: '1' }, { id: 'c-zly', name: '' }], vehicles: [], orders: []
    };
    assert.equal((await api('POST', '/import', broken)).status, 400);
    assert.ok(!(await getRepo().getCustomer('c-nowy')));
  });
});
