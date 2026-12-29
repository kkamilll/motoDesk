import { hashPassword, validatePasswordStrength } from '../auth.js';
import { DEFAULT_SETTINGS } from '../../src/data/defaultSettings.js';
import { DEFAULT_BAYS, loadDemoData } from './demoData.js';
import type { WorkshopRepository } from './types.js';

const DEV_ADMIN = { email: 'admin@motodesk.pl', password: 'admin123' };

const isProduction = () => process.env.NODE_ENV === 'production';

async function seedFirstAdmin(repo: WorkshopRepository): Promise<void> {
  if ((await repo.countUsers()) > 0) return;
  const email = process.env.DEFAULT_ADMIN_EMAIL?.trim();
  const password = process.env.DEFAULT_ADMIN_PASSWORD;

  let account: { name: string; email: string; password: string } | null = null;
  const passwordProblem = password ? validatePasswordStrength(password) : null;
  if (passwordProblem) console.warn(`[SETUP] Pominięto DEFAULT_ADMIN_PASSWORD: ${passwordProblem}`);
  if (email && password && !passwordProblem) {
    account = { name: 'Administrator Warsztatu', email, password };
  } else if (!isProduction()) {
    account = { name: 'Właściciel Warsztatu', ...DEV_ADMIN };
  }
  if (!account) return;

  await repo.createUser({
    id: 'u-admin',
    name: account.name,
    email: account.email,
    passwordHash: hashPassword(account.password),
    role: 'admin',
    createdAt: new Date().toISOString()
  });
}

/**
 * Przygotowuje pustą bazę do pracy. Dane demonstracyjne trafiają do niej tylko lokalnie,
 * a w produkcji wyłącznie po jawnym ustawieniu SEED_DEMO_DATA=true.
 */
export async function seedIfEmpty(repo: WorkshopRepository): Promise<void> {
  await seedFirstAdmin(repo);

  const [customers, orders, bays] = await Promise.all([repo.listCustomers(), repo.listOrders(), repo.listBays()]);
  if (customers.length || orders.length || bays.length) return;

  await repo.saveSettings((await repo.getSettings()) ?? DEFAULT_SETTINGS);
  if (!isProduction() || process.env.SEED_DEMO_DATA === 'true') {
    await loadDemoData(repo);
  } else {
    for (const bay of DEFAULT_BAYS) await repo.saveBay(bay);
  }
}
