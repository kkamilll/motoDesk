import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type ViteDevServer } from 'vite';

type DemoRequest = (url: string, method?: string, body?: string) => Promise<{ status: number; body: any }>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('Wersja demo (GitHub Pages) na trasach serwera', () => {
  let vite: ViteDevServer;
  let demoRequest: DemoRequest;
  const api = (method: string, url: string, body?: unknown) =>
    demoRequest(`/api${url}`, method, body === undefined ? undefined : JSON.stringify(body));
  const login = (role: string) => api('POST', '/auth/login', { role });

  before(async () => {
    vite = await createServer({
      mode: 'demo',
      logLevel: 'error',
      appType: 'custom',
      server: { middlewareMode: true, hmr: false, ws: false },
      optimizeDeps: { noDiscovery: true }
    });
    ({ demoRequest } = (await vite.ssrLoadModule('/src/demo/backend.ts')) as { demoRequest: DemoRequest });
  });
  after(() => vite.close());
  beforeEach(() => api('POST', '/auth/logout'));

  it('chroni panel przed niezalogowanymi', async () => {
    for (const url of ['/bootstrap', '/customers', '/export', '/nie-istnieje']) {
      assert.equal((await api('GET', url)).status, 401, url);
    }
    assert.equal((await login('constructor')).status, 400);
  });

  it('pilnuje uprawnień ról tak jak serwer', async () => {
    await login('mechanik');
    assert.equal((await api('POST', '/customers', { name: 'X', phone: '1' })).status, 403);
    assert.equal((await api('GET', '/export')).status, 403);
    assert.equal((await api('GET', '/customers')).status, 200);
  });

  it('zdejmuje części ze stanu, a po usunięciu zlecenia je zwraca', async () => {
    await login('admin');
    const stock = async () =>
      (await api('GET', '/inventory')).body.find((i: { id: string }) => i.id === 'part1').stockQuantity as number;
    const start = await stock();
    const created = await api('POST', '/orders', {
      customerId: 'c1',
      vehicleId: 'v1',
      partItems: [{ partId: 'part1', name: 'Olej', quantity: 2, unitPrice: 10 }]
    });
    assert.equal(created.status, 201);
    assert.match(created.body.order.trackingCode, /^MD(-[0-9A-F]{4}){3}$/);
    assert.equal(await stock(), start - 2);
    assert.equal((await api('DELETE', `/orders/${created.body.order.id}`)).status, 200);
    assert.equal(await stock(), start);
  });

  it('odtwarza własny eksport i przywraca dane demo', async () => {
    await login('admin');
    const exported = (await api('GET', '/export')).body;
    await api('POST', '/customers', { name: 'Nowy', phone: '600100200' });
    const reset = await api('POST', '/reset-demo');
    assert.equal(reset.body.customers.length, exported.customers.length);
    const imported = await api('POST', '/import', exported);
    assert.equal(imported.status, 200);
    assert.deepEqual(
      imported.body.orders.map((o: { id: string }) => o.id).sort(),
      exported.orders.map((o: { id: string }) => o.id).sort()
    );
  });
});
