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
  await expect(page.getByText('Rs 810', { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Rs 810', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: /Edit Lunch/ }).click();
  await page.getByLabel('Amount in rupees').fill('500');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Rs 860', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: /Edit Bus/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Rs 740', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Rs 860', { exact: true }).first()).toBeVisible();
});

async function openAddSheet(page: Page) {
  await page.goto('/month');
  await page.getByRole('button', { name: 'Add an expense' }).click();
}

async function expectTheTestBill(page: Page) {
  await expect(page).toHaveURL(/\/review$/, { timeout: 60_000 });
  await expect(page.getByLabel('What was it for')).toHaveValue('Keells Super');
  // The bill also shows a sub total (3,155), cash (5,000) and balance (1,915).
  await expect(page.getByLabel('Amount in rupees')).toHaveValue('3,085');
  await expect(page.getByRole('radio', { name: 'Groceries' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Make the bill photo big' })).toBeVisible();
}

test('reads a bill from the camera', async ({ page }) => {
  await openAddSheet(page);
  await page.getByRole('button', { name: /^Photo/ }).click();
  await page.getByRole('button', { name: 'Take the photo' }).click(); // the test camera sees e2e/bill.mjpeg
  await expectTheTestBill(page);
});

test('reads a bill from a saved photo', async ({ page }) => {
  await page.goto('/scan');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'My photos' }).click();
  await (await chooser).setFiles('e2e/bill.jpg');
  await expectTheTestBill(page);
});

test('still helps when the camera is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto('/scan');
  await expect(page.getByText('I can’t see yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose a photo' })).toBeVisible();
});

test('adds expenses by voice', async ({ page }) => {
  // Chrome cannot hear anything in a test, so this stands in for its speech service.
  await page.addInitScript(() => {
    class FakeSpeech extends EventTarget {
      start() {
        this.dispatchEvent(new Event('start'));
        const alternative = { transcript: 'lunch 450 and bus 120', confidence: 0.9 };
        const result = Object.assign([alternative], { isFinal: true });
        setTimeout(() => this.dispatchEvent(Object.assign(new Event('result'), { results: [result], resultIndex: 0 })), 300);
        setTimeout(() => this.dispatchEvent(new Event('end')), 600);
      }
      stop() {}
      abort() {}
    }
    Object.assign(window, { webkitSpeechRecognition: FakeSpeech, SpeechRecognition: FakeSpeech });
  });
  await openAddSheet(page);
  await page.getByRole('button', { name: /^Speak/ }).click();
  await expect(page.getByText('“lunch 450 and bus 120”')).toBeVisible();
  await expect(page.getByText('Got it!')).toBeVisible();
  await page.getByRole('button', { name: 'Check and save Rs 570' }).click();
  await page.getByRole('button', { name: 'Save Rs 570' }).click();
  await expect(page.getByText('Rs 570', { exact: true }).first()).toBeVisible();
});

test('budgets for the month and for one category', async ({ page }) => {
  await type(page, 'rent 9000, lunch 450');
  await page.getByRole('tab', { name: 'Budget' }).click();
  await page.getByLabel('Monthly budget in rupees').fill('8,000');
  await page.getByRole('button', { name: 'Save budget' }).click();
  await expect(page.getByText('Rs 1,450 over', { exact: true }).filter({ visible: true })).toHaveCount(1);

  await page.getByRole('button', { name: /^Eating out budget/ }).click();
  await page.getByLabel('Eating out budget in rupees').fill('1,000');
  await page.getByRole('button', { name: 'Save budget' }).click();
  await expect(page.getByText('Rs 550 left')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Rs 550 left')).toBeVisible();

  await page.getByRole('tab', { name: 'Home' }).click();
  await expect(page.getByText(/Rs\s1,450 over your budget/)).toBeVisible();
});

test('tabs you left cannot be reached by a screen reader', async ({ page }) => {
  await type(page, 'lunch 450');
  await page.getByRole('tab', { name: 'Expenses' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Expenses');
  await expect(page.getByRole('button', { name: 'Settings' })).toHaveCount(0); // it is on Home
});

test('search, calendar and category filter', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 9));
  await type(page, 'yesterday lunch 450');
  await type(page, 'bus 120');
  await page.getByRole('tab', { name: 'Expenses' }).click();
  await expect(page.getByText('2 expenses')).toBeVisible();
  await page.getByLabel('Search expenses').fill('lun');
  await expect(page.getByText('1 expense', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByRole('radio', { name: 'Calendar' }).click();
  await page.getByRole('button', { name: 'Yesterday, Rs 450' }).click();
  await expect(page.getByRole('button', { name: /Edit Lunch/ })).toBeVisible();

  await page.getByRole('tab', { name: 'Stats' }).click();
  await page.getByRole('link', { name: /^Transport, Rs\s120/ }).click();
  await expect(page.getByText('Only transport')).toBeVisible();
  await page.getByRole('button', { name: 'Show all categories' }).click();
  await expect(page.getByText('Only transport')).toHaveCount(0);
});

test('saves a copy as a file', async ({ page }) => {
  await type(page, 'tea 80');
  await page.getByRole('button', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Save a copy/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^viyadam-.*\.csv$/);
});

test('opens and saves with no internet', async ({ page, context }) => {
  await page.goto('/month?sw=1');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await type(page, 'tea 80');
  await page.reload();
  await expect(page.getByText('Rs 80', { exact: true }).first()).toBeVisible();
});

test('nothing runs off the side on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await type(page, 'lunch 123,456.75');
  await page.getByRole('button', { name: /Edit Lunch/ }).click();
  const box = await page.getByLabel('Amount in rupees').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(320 - 16);
  for (const path of ['/', '/month', '/expenses', '/stats', '/budget', '/add', '/scan', '/speak', '/settings']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test('an example from the empty screen can be saved and undone', async ({ page }) => {
  await page.goto('/month');
  await page.getByRole('button', { name: 'lunch 450, bus 120' }).click();
  await page.getByRole('button', { name: 'Check and save Rs 570' }).click();
  await page.getByRole('button', { name: /Change Bus/ }).click();
  await page.getByLabel('Amount in rupees').fill('100');
  await page.getByRole('button', { name: 'Save Rs 550' }).click();
  await expect(page.getByText('Saved 2 expenses, Rs 550')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Add your first expense')).toBeVisible();
});

test('tapping a day in the chart shows that day', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 9));
  await type(page, 'yesterday lunch 450');
  await page.getByRole('tab', { name: 'Stats' }).click();
  const lunch = page.getByRole('button', { name: /Edit Lunch/ });
  await page.getByTestId('day-2026-12-21').click();
  await expect(lunch).toBeVisible();
});

test('learns your name and budget on the first visit', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 9));
  await page.goto('/month');
  await page.getByLabel('Your name').fill('Geemal');
  await page.getByLabel('Monthly budget in rupees').fill('40,000');
  await page.getByRole('button', { name: 'Nice to meet you' }).click();
  await expect(page.getByText('Good morning, Geemal')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Good morning, Geemal')).toBeVisible();
  await expect(page.getByLabel('Your name')).toHaveCount(0);
});

test('the charts say in words what they show', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 9));
  await type(page, 'kottu 750, bus 250');
  await page.getByRole('tab', { name: 'Stats' }).click();
  await expect(page.getByRole('img', { name: 'Your spending by category: Eating out 75%, Transport 25%' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Rs 1,000 spent so far/ })).toBeVisible();
});

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });
  test('the background is dark too', async ({ page }) => {
    await page.goto('/month');
    // Soft text on the page background, where unreadable text showed up before.
    const text = page.getByText('then show me a bill');
    await expect(text).toHaveCSS('color', 'rgb(165, 171, 188)');
    const back = await text.evaluate((el) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const c = getComputedStyle(e).backgroundColor;
        if (c !== 'rgba(0, 0, 0, 0)') return c;
      }
    });
    expect(back).toBe('rgb(26, 29, 38)');
  });
});

test('shows the current month, not the month it was built in', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 2, 10, 9));
  await page.goto('/expenses');
  await expect(page.getByText('March 2027')).toBeVisible();
});
