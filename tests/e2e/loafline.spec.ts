import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

async function open(page: Page): Promise<string[]> {
  const browserErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  page.on('pageerror', (error) => browserErrors.push(error.message));
  await page.goto('/loafline/');
  await expect(page.getByRole('heading', { name: /See what changed/ })).toBeVisible();
  return browserErrors;
}

async function acceptSample(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Open a sample proof' }).click();
  await expect(page.getByText('Accepted comparison')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Within calibrated support')).toBeVisible();
}

test('happy path renders an interactive accepted proof', async ({ page }, testInfo: TestInfo) => {
  const errors = await open(page);
  await acceptSample(page);
  const slider = page.getByLabel('Move through the proof');
  await slider.fill('5');
  await expect(page.getByText('82 minutes', { exact: true })).toBeVisible();
  await expect(page.locator('#loaf .observed-loaf')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Rise over normalized proof time' })).toBeVisible();
  await expect(page.getByText(/No account, upload, tracking/)).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('loafline:accepted:v1'));
  expect(stored).toContain('receipt_hash');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  if (process.env.CAPTURE_SCREENSHOTS === '1') {
    await mkdir('docs/screenshots', { recursive: true });
    await page.screenshot({ path: `docs/screenshots/${testInfo.project.name}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
});

test('adversarial input preserves the last accepted state', async ({ page }) => {
  const errors = await open(page);
  await acceptSample(page);
  const receipt = await page.locator('details code').textContent();
  const manifest = page.getByLabel('Proofing session JSON');
  const value = await manifest.inputValue();
  const parsed = JSON.parse(value) as { current: { readings: Array<{ minute: number }> } };
  parsed.current.readings[3]!.minute = parsed.current.readings[2]!.minute;
  await manifest.fill(JSON.stringify(parsed));
  await page.getByRole('button', { name: 'Compare this proof' }).click();
  await expect(page.getByRole('alert')).toContainText('Last accepted view preserved');
  await expect(page.locator('details code')).toHaveText(receipt ?? '');
  await expect(page.getByText('Accepted comparison')).toBeVisible();
  expect(errors).toEqual([]);
});

test('restart restores the exact accepted receipt', async ({ page }) => {
  const errors = await open(page);
  await acceptSample(page);
  const receipt = await page.locator('details code').textContent();
  await page.reload();
  await expect(page.getByText('Accepted comparison')).toBeVisible();
  await expect(page.locator('details code')).toHaveText(receipt ?? '');
  await expect(page.getByText('Within calibrated support')).toBeVisible();
  expect(errors).toEqual([]);
});

test('ONNX runtime failure preserves the restored accepted state', async ({ page }) => {
  const errors = await open(page);
  await acceptSample(page);
  const receipt = await page.locator('details code').textContent();
  await page.route('**/model/residual.onnx', async (route) => {
    await route.abort('failed');
  });
  await page.reload();
  await expect(page.getByText('Accepted comparison')).toBeVisible();
  await page.getByRole('button', { name: 'Open a sample proof' }).click();
  await expect(page.getByRole('alert')).toContainText('Last accepted view preserved');
  await expect(page.locator('details code')).toHaveText(receipt ?? '');
  expect(errors).toEqual(['Failed to load resource: net::ERR_FAILED']);
});
