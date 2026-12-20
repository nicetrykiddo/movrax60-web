import { test, expect } from '@playwright/test';

test('the mascot draws on demand, and the archive and roster need no scene', async ({
  page,
}) => {
  const errors: string[] = [];
  const assets: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (req) => {
    if (/\/(?:keep|audio|silk|models)\//.test(req.url()))
      assets.push(req.url());
  });
  await page.goto('/');
  const canvas = page.locator('.mascot canvas');
  await expect(canvas).toBeVisible();
  const before = await canvas.screenshot();
  await canvas.hover({ position: { x: 30, y: 50 } });
  await page.waitForTimeout(350);
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toHaveCount(0);
  await expect(page.locator('.mascot img')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(canvas).toBeVisible();
  for (const route of ['/members/', '/results/']) {
    await page.goto(route);
    await expect(page.locator('canvas')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  expect(assets).toEqual([]);
});

test('no WebGL leaves the team mark and native navigation available', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      id: string,
      ...args: unknown[]
    ) {
      if (id.includes('webgl')) return null;
      return Reflect.apply(original, this, [id, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('.mascot img')).toBeVisible();
  await page.getByRole('link', { name: 'Contact' }).click();
  await expect(page.locator('#contact')).toBeInViewport();
  await page.getByRole('link', { name: 'Members', exact: true }).click();
  await expect(page.locator('.profiles')).toBeVisible();
});

test('touch preserves the native page width and follows profile links', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
  });
  try {
    await page.goto('/');
    await page.waitForSelector('.mascot canvas');
    for (const width of [320, 375, 390, 540, 768, 880, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.mascot').tap();
    await page.locator('#members li a').first().tap();
    await expect(page.locator('.profile:target')).toBeInViewport();
  } finally {
    await page.close();
  }
});
