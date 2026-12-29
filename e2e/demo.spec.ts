import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Zbiera błędy strony i żądania, które wyszły poza pliki demo. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', e => problems.push(`błąd: ${e.message}`));
  page.on('console', m => m.type() === 'error' && problems.push(`konsola: ${m.text()}`));
  page.on('response', r => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  page.on('request', r => {
    const url = new URL(r.url());
    if (url.protocol.startsWith('http') && !url.pathname.startsWith('/MotoDesk/')) problems.push(`poza demo: ${r.url()}`);
  });
  return problems;
}

async function enter(page: Page, role: string) {
  await page.goto('panel');
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click();
  await expect(page).toHaveURL(/\/MotoDesk\/panel/);
}

test('404.html otwiera podstrony na GitHub Pages', () => {
  expect(fs.readFileSync('dist-demo/404.html', 'utf8')).toBe(fs.readFileSync('dist-demo/index.html', 'utf8'));
});

test('strona warsztatu, panel i wszystkie widoki działają bez serwera', async ({ page }) => {
  const problems = watch(page);
  await page.goto('');
  await expect(page.getByText('Wersja demonstracyjna')).toBeVisible();
  await enter(page, 'Administrator');
  for (const view of ['dashboard', 'orders', 'calendar', 'customers', 'inventory', 'bays', 'reports', 'settings']) {
    await page.goto(`panel/${view}`);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
  }
  expect(problems).toEqual([]);
});

test('rezerwacja klienta trafia do panelu i przetrwa odświeżenie', async ({ page }) => {
  await page.goto('');
  const form = page.locator('#rezerwacja form');
  await form.locator('input[type="text"]').first().fill('Test Demo');
  await form.locator('input[type="tel"]').fill('600100200');
  await form.locator('input[type="text"]').nth(1).fill('Skoda Octavia');
  await form.locator('input[type="date"]').fill('2030-01-15');
  await form.locator('button[type="submit"]').click();
  await expect(page.getByText('Zgłoszenie zostało wysłane').first()).toBeVisible();
  await enter(page, 'Doradca');
  await expect(page.getByText('Test Demo').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Test Demo').first()).toBeVisible();
});

test('klient akceptuje kosztorys pod linkiem ze śledzeniem', async ({ page }) => {
  const problems = watch(page);
  await page.goto('status/VW-7890X');
  await expect(page.getByText('Volkswagen').first()).toBeVisible();
  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: /akceptuj/i }).first().click();
  await expect(page.getByText(/zaakceptowan/i).first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('mechanik nie widzi raportów ani ustawień firmy', async ({ page }) => {
  await enter(page, 'Mechanik');
  await page.goto('panel/settings');
  await expect(page.getByText('Twoje konto').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Raporty|Finanse/ })).toHaveCount(0);
});
