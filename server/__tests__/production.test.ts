import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// Konfiguracja jest czytana przy imporcie modułów, dlatego serwer wczytujemy dopiero w before()
Object.assign(process.env, {
  NODE_ENV: 'production',
  DATABASE_PATH: ':memory:',
  MONGODB_URI: '',
  BACKUP_DISABLED: 'true',
  JWT_SECRET: 'tylko-do-testow-0123456789abcdefghij',
  SETUP_TOKEN: 'klucz-testowy',
  TRUST_PROXY: ''
});

describe('Tryb produkcyjny', () => {
  let server: Server;
  let close: () => Promise<void>;
  let baseUrl = '';
  let cookie = '';

  const api = (method: string, url: string, body?: unknown, headers: Record<string, string> = {}) =>
    fetch(`${baseUrl}/api${url}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MotoDesk', Cookie: cookie, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  const account = (n: number, setupToken?: string) => ({
    name: `Admin ${n}`,
    email: `admin${n}@example.com`,
    password: 'dlugie-haslo-1',
    setupToken
  });

  before(async () => {
    const db = await import('../db/index.js');
    const { createApp } = await import('../app.js');
    close = db.closeDatabase;
    await db.initDatabase();
    await new Promise<void>(resolve => {
      server = createApp().listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await close();
  });

  it('nie tworzy konta demo i nie podpowiada loginu', async () => {
    const status = await (await api('GET', '/auth/setup-status')).json();
    assert.deepEqual(status, { needsSetup: true, requiresSetupToken: true, setupAvailable: true });
    const login = await api('POST', '/auth/login', { email: 'admin@motodesk.pl', password: 'admin123' });
    assert.equal(login.status, 401);
  });

  it('wymaga poprawnego SETUP_TOKEN', async () => {
    assert.equal((await api('POST', '/auth/setup', account(1))).status, 403);
    assert.equal((await api('POST', '/auth/setup', account(1, 'zly-klucz'))).status, 403);
  });

  it('przy równoległych próbach zakłada tylko jednego administratora', async () => {
    const replies = await Promise.all([1, 2, 3].map(n => api('POST', '/auth/setup', account(n, 'klucz-testowy'))));
    assert.deepEqual(replies.map(r => r.status).sort(), [201, 403, 403]);
    const setCookie = replies.find(r => r.status === 201)!.headers.get('set-cookie') || '';
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Strict/);
    cookie = setCookie.split(';')[0];
    assert.equal((await (await api('GET', '/users')).json()).length, 1);
  });

  it('startuje bez danych demo i nie pozwala skasować bazy resetem', async () => {
    const data = await (await api('GET', '/bootstrap')).json();
    assert.equal(data.customers.length, 0);
    assert.equal(data.features.demoReset, false);
    assert.equal((await api('POST', '/reset-demo')).status, 403);
  });

  it('nie udostępnia API innym stronom i wysyła nagłówki ochronne', async () => {
    const res = await api('GET', '/health', undefined, { Origin: 'https://obca-strona.example' });
    assert.equal(res.headers.get('access-control-allow-origin'), null);
    assert.match(res.headers.get('content-security-policy') || '', /script-src 'self'/);
    assert.ok(res.headers.get('strict-transport-security'));
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });
});
