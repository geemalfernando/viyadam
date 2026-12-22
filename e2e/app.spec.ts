import { expect, test, type Page } from '@playwright/test';

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

async function type(page: Page, text: string) {
  await page.goto('/add');
  await page.getByLabel('What you spent').fill(text);
  await page.getByRole('button', { name: /Check and save Rs/ }).click();
  await page.getByRole('button', { name: /^Save Rs/ }).click();
  await expect(page).toHaveURL(/\/month$/);
}

test('landing page: demo works, and the links go to the right place', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('See where your month goes.');
  await page.getByLabel('Try it').fill('kottu 850 and tuk 300');
  await expect(page.locator('.total')).toContainText('Rs 1,150');
  await expect(page.getByRole('link', { name: 'Download Android APK' })).toHaveAttribute('href', /releases\/latest\/download\/viyadam\.apk$/);
  await page.getByRole('link', { name: 'Open web app' }).first().click();
  await expect(page).toHaveURL(/\/month$/);
});

test('type, save, reload, edit, delete', async ({ page }) => {
  await type(page, 'lunch 450, bus 120 and 3 buns 80 each');
  await expect(page.getByText('Rs 810', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Rs 810', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Edit Lunch/ }).click();
  await page.getByLabel('Amount in rupees').fill('500');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Rs 860', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Edit Bus/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Yes, delete it' }).click();
  await expect(page.getByText('Rs 740', { exact: true })).toBeVisible();
});

test('reads the total, shop and date from a photo of a bill', async ({ page }) => {
  await page.goto('/scan');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a saved photo' }).click();
  await (await chooser).setFiles('e2e/bill.jpg');
  await expect(page).toHaveURL(/\/review$/, { timeout: 60_000 });
  await expect(page.getByLabel('What was it for')).toHaveValue('Keells Super');
  // The bill also shows a sub total (3,155), cash (5,000) and balance (1,915).
  await expect(page.getByLabel('Amount in rupees')).toHaveValue('3,085');
  await expect(page.getByRole('radio', { name: 'Groceries' })).toBeChecked();
});

test('budget and export', async ({ page }) => {
  await type(page, 'rent 9000');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Monthly budget in rupees').fill('8,000');
  await page.getByRole('button', { name: 'Save budget' }).click();
  await expect(page.getByText('Budget saved.')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Save a copy/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^viyadam-.*\.csv$/);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('Rs 1,000 over your budget.')).toBeVisible();
});

test('opens and saves with no internet', async ({ page, context }) => {
  await page.goto('/month?sw=1');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await type(page, 'tea 80');
  await page.reload();
  await expect(page.getByText('Rs 80', { exact: true })).toBeVisible();
});

test('nothing runs off the side on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await type(page, 'lunch 123,456.75');
  await page.getByRole('button', { name: /Edit Lunch/ }).click();
  const box = await page.getByLabel('Amount in rupees').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(320 - 16);
  for (const path of ['/', '/month', '/add', '/scan', '/settings']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });
  test('the background is dark too', async ({ page }) => {
    await page.goto('/month');
    const screen = page.getByRole('heading', { level: 1 }).locator('xpath=../..');
    await expect(screen).toHaveCSS('background-color', 'rgb(13, 20, 36)');
  });
});

test('shows the current month, not the month it was built in', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 2, 10, 9));
  await page.goto('/month');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('March 2027');
});
