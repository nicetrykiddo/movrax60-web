import { test, expect } from '@playwright/test';

test('the original team mark renders without a canvas or scene downloads', async ({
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
  const logo = page.locator('.mascot');
  await expect(logo).toHaveAttribute('src', '/scenes/team-logo.webp');
  await expect(logo).toHaveJSProperty('naturalWidth', 256);
  await expect(logo).toHaveJSProperty('draggable', false);
  await expect(page.locator('canvas')).toHaveCount(0);
  for (const route of ['/members/', '/results/']) {
    await page.goto(route);
    await expect(page.locator('canvas')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  expect(assets).toEqual([]);
});

test('branding resists selection while contact and team data stay copyable', async ({
  page,
}) => {
  await page.goto('/');
  for (const selector of ['.intro h1', '.intro p', '.bar nav']) {
    await expect(page.locator(selector)).toHaveCSS('user-select', 'none');
  }
  const title = (await page.locator('.intro h1').boundingBox())!;
  await page.mouse.move(title.x + 10, title.y + title.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    title.x + title.width * 0.8,
    title.y + title.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('');
  for (const selector of [
    '#contact a[href^="mailto:"]',
    '#members li a',
    '#standings li span',
  ]) {
    await expect(page.locator(selector).first()).not.toHaveCSS(
      'user-select',
      'none',
    );
  }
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
    await page.waitForSelector('.mascot');
    for (const width of [320, 375, 390, 540, 768, 880, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#members li a').first().tap();
    await expect(page.locator('.profile:target')).toBeInViewport();
  } finally {
    await page.close();
  }
});
