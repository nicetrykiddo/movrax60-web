import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('public results use the event link and omit sourcing notes', async ({
  request,
}) => {
  for (const path of ['/', '/members/', '/results/', '/field-notes/']) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(await response.text()).not.toMatch(
      /player[- ]report|linkedin.com\/in\/kelvin-danquah/i,
    );
  }
});

test('scores and ranks remain intact at phone widths', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/results/#all-results');
    const wrapped = await page
      .locator('table td, table thead th')
      .evaluateAll((cells) =>
        cells
          .filter((cell) => {
            const range = document.createRange();
            range.selectNodeContents(cell);
            return (
              new Set(Array.from(range.getClientRects(), (rect) => rect.top))
                .size > 1
            );
          })
          .map((cell) => cell.textContent),
      );
    expect(wrapped).toEqual([]);
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
  }
});
