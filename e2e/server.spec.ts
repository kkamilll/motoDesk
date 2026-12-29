import { expect, test } from '@playwright/test';

test('pierwsze uruchomienie: konto z SETUP_TOKEN, wylogowanie i ponowne logowanie', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto('panel');
  await expect(page.getByText('Wersja demonstracyjna')).toHaveCount(0);
  await page.getByPlaceholder('Wklej klucz z panelu hostingu').fill('klucz-e2e');
  await page.getByPlaceholder('np. Jan Kowalski').fill('Test Admin');
  await page.locator('input[type="email"]').fill('admin@example.com');
  await page.locator('input[autocomplete="new-password"]').fill('haslo-testowe-1');
  await page.getByRole('button', { name: 'Zakończ konfigurację' }).click();
  await expect(page.locator('main')).toBeVisible();

  await page.reload();
  await expect(page.locator('main')).toBeVisible();
  const session = (await page.context().cookies()).find(c => c.name === 'motodesk_token');
  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict' });

  await page.context().clearCookies();
  await page.goto('panel');
  await page.locator('input[type="email"]').fill('admin@example.com');
  await page.locator('input[type="password"]').fill('haslo-testowe-1');
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(page.locator('main')).toBeVisible();
  expect(errors).toEqual([]);
});
