import { expect, test, type Locator, type Page } from '@playwright/test';
import records from '../records.json' with { type: 'json' };
import { prepareRoster } from '../app/members/roster';
import { pages, siteOrigin } from '../app/site-metadata';

const hero = (page: Page) => page.getByRole('heading', { name: 'movrax60', exact: true });
const ready = (page: Page) => page.locator('.loom[data-ready]');
const roster = prepareRoster(records.members);
async function swipe(page: Page, target: Locator, dx: number, dy = 0) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error('Gesture target is outside the page');
  const viewport = page.viewportSize()!;
  const left = Math.max(box.x, 0);
  const right = Math.min(box.x + box.width, viewport.width);
  const x = left + (right - left) * (dx < 0 ? 0.8 : 0.2);
  const y = Math.max(20, Math.min(box.y + box.height / 2, viewport.height - 40));
  const cdp = await page.context().newCDPSession(page);
  try {
    const startTime = Date.now() / 1000 - 0.25;
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
      timestamp: startTime,
    });
    for (let step = 1; step <= 12; step++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + dx * step / 12, y: y + dy * step / 12 }],
        timestamp: startTime + step * 0.01,
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: startTime + 0.13 });
  } finally {
    await cdp.detach();
  }
}

test.describe('Small-screen HTML fallback', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 740 } });

  test('all four routes expose content at 320px without JavaScript', async ({ page }) => {
    await page.goto('/');
    await expect(hero(page)).toBeInViewport();
    await expect(hero(page)).toHaveCSS('user-select', 'none');
    const pageLinks = page.getByRole('navigation', { name: 'Page links' });
    for (const route of ['/results/', '/members/', '/field-notes/']) {
      await expect(pageLinks.locator(`a[href="${route}"]`)).toBeVisible();
    }
    await expect(page.locator('#contact a').filter({ hasText: /CTFtime/i })).toHaveAttribute('href', records.source);
    for (const path of ['/', '/results/', '/members/', '/field-notes/']) {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
    }
    await page.goto('/results/');
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(records.events.length + records.htb.competitions.length + 1);
    await page.goto('/members/#player-clay_cs');
    await expect(page.locator('#player-clay_cs')).toBeInViewport();
  });
});

test('all direct member links resolve to the right handle and public profile', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { id, handle, label, profile } of roster) {
    const hash = '#' + encodeURIComponent(id);
    await page.goto('/members/' + hash);
    const member = page.locator(`[id=${JSON.stringify(id)}]`);
    await expect(member).toBeInViewport();
    await expect(member).toContainText(label);
    if (handle === 'nicetrykiddo') await expect(member).toContainText('Captain');
    const active = page.getByRole('navigation', { name: 'Choose a member' }).locator('a[aria-current]');
    await expect(active).toHaveAttribute('href', hash);
    if (profile) await expect(member.locator(`a[href="${profile}"]`)).toBeVisible();
  }
});

test('the roster accepts new members with just a name, bio and optional image', () => {
  const [newMember, fallback] = prepareRoster([
    { name: 'Vera Tide', bio: 'I enjoy reversing challenges.', image: '/members/vera-tide.webp' },
    { handle: 'nightbell' },
  ]);
  expect(newMember).toMatchObject({
    id: 'player-vera-tide',
    label: 'Vera Tide',
    bio: 'I enjoy reversing challenges.',
    image: '/members/vera-tide.webp',
  });
  expect(fallback.image).toMatch(/^\/scenes\//);
  expect(() => prepareRoster([{ name: 'Vera Tide' }, { handle: 'vera-tide' }])).toThrow(/distinct handle/);
});

test('sound is requested only after activation and can be muted again', async ({ page }) => {
  const audio: string[] = [];
  page.on('request', req => { if (/\.mp3(?:$|\?)/.test(req.url())) audio.push(req.url()); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/members/');
  const off = page.getByRole('button', { name: /sound off/i });
  await expect(off).toBeVisible();
  expect(audio).toEqual([]);
  await off.press('Enter');
  const on = page.getByRole('button', { name: /sound on/i });
  await expect(on).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => audio.some(url => url.endsWith('/audio/window.mp3'))).toBe(true);
  await page.locator('nav a[href="/results/"]:visible').first().click();
  await expect.poll(() => audio.some(url => url.endsWith('/audio/projector.mp3'))).toBe(true);
  await expect(on).toHaveAttribute('aria-pressed', 'true');
  await on.press('Space');
  await expect(off).toHaveAttribute('aria-pressed', 'false');
});

test('missing WebGL preserves navigation from the flag to results and members', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...args: unknown[]) {
      if (id.includes('webgl')) return null;
      return Reflect.apply(getContext, this, [id, ...args]);
    } as typeof getContext;
  });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(hero(page)).toBeInViewport();
  await page.locator('nav a[href="/results/"]:visible').first().click();
  await expect(page.locator('#all-results')).toBeVisible();
  await page.locator('nav a[href="/members/"]:visible').first().click();
  await expect(page.locator('main h1')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the Blender scene supports direct dragging without a hem toggle', async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.loom[data-ready]')).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole('button', { name: /(?:lift|lower) the hem/i })).toHaveCount(0);
  const target = page.locator('.grab');
  const bounds = (await target.boundingBox())!;
  const x = bounds.x + bounds.width * 0.25;
  const y = bounds.y + bounds.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + Math.min(260, bounds.width * 0.65), y - 10, { steps: 12 });
  await page.mouse.up();
  await expect(target).toHaveAttribute('aria-hidden', 'true');
  await page.locator('#contact').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await page.getByRole('link', { name: /movrax60 home/i }).click();
  await expect(hero(page)).toBeInViewport();
  expect(errors).toEqual([]);
});

test('the homepage has usable links while the stitched flag loads', async ({ page }) => {
  let releaseModel!: () => void;
  const modelGate = new Promise<void>(resolve => { releaseModel = resolve; });
  await page.route('**/models/silk.glb', async route => {
    await modelGate;
    await route.continue();
  });
  try {
    await page.goto('/');
    await expect(hero(page)).toBeVisible();
    await expect(page.locator('.stage-fallback img')).toBeInViewport();
    await expect(page.locator('.pill-nav a[href="#featured"]')).toBeVisible();
    await expect(page.locator('.pill-nav a[href="#members"]')).toBeVisible();
    await page.locator('.pill-nav a[href="#members"]').press('Enter');
    await expect(page.locator('#members h2')).toBeFocused();
  } finally {
    releaseModel();
  }
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
});

test('the mascot loads on demand, retries, and returns focus to the flag control', async ({ page }) => {
  let requests = 0;
  await page.route('**/models/crest.glb', route => {
    requests++;
    return requests === 1 ? route.abort() : route.continue();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
  const toggle = page.getByRole('button', { name: 'Reveal the crest' });
  expect(requests).toBe(0);
  await toggle.press('Enter');
  await expect(page.getByRole('status')).toContainText('The crest couldn’t load.');
  await toggle.press('Enter');
  const turner = page.getByRole('group', { name: 'Rotate the mascot' });
  await expect(turner).toBeVisible();
  await expect(turner).toBeFocused();
  await turner.press('ArrowRight');
  await expect(page.locator('.film')).toHaveAttribute('data-scene', 'identity');
  await expect(page.locator('canvas')).toHaveCount(1);
  await turner.press('Escape');
  await expect(turner).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.press('Enter');
  await page.locator('#contact').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.film')).not.toHaveAttribute('data-crest');
  expect(requests).toBe(2);
});

test('clicking the stitched wizard reveals the crest while dragging or tapping the hem stays on the flag', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
  const film = page.locator('.film');
  await page.mouse.click(720, 680);
  await expect(film).not.toHaveAttribute('data-crest');
  await page.mouse.move(720, 540);
  await expect(film).toHaveAttribute('data-crest-hover', '');
  await page.mouse.down();
  await page.mouse.move(825, 540, { steps: 8 });
  await page.mouse.up();
  await expect(film).not.toHaveAttribute('data-crest');
  await page.mouse.click(720, 540);
  await expect(film).toHaveAttribute('data-crest', 'open');
  await page.mouse.click(720, 540);
  await expect(film).not.toHaveAttribute('data-crest');
});

test('the animated particle reveal renders without a WebGL error', async ({ page }) => {
  const shaderErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /shader|WebGLProgram/i.test(message.text())) shaderErrors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
  const film = page.locator('.film');
  await page.mouse.move(720, 540);
  await expect(film).toHaveAttribute('data-cloth-hover', '');
  await page.mouse.down();
  await expect(film).toHaveAttribute('data-cloth-pressed', '');
  await page.mouse.move(787, 531, { steps: 6 });
  await page.mouse.up();
  await expect(film).not.toHaveAttribute('data-cloth-pressed');
  await page.mouse.move(40, 110);
  await expect(film).not.toHaveAttribute('data-cloth-hover');
  const toggle = page.getByRole('button', { name: 'Reveal the crest' });
  await toggle.press('Enter');
  const turner = page.getByRole('group', { name: 'Rotate the mascot' });
  await expect(turner).toBeVisible();
  await page.evaluate(() => new Promise<void>(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }));
  expect(shaderErrors).toEqual([]);
});

test('a tap on the wizard works without mouse hover', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    await page.goto((test.info().project.use.baseURL ?? '') + '/');
    await expect(ready(page)).toBeVisible({ timeout: 20000 });
    await page.touchscreen.tap(195, 430);
    await expect(page.locator('.film')).toHaveAttribute('data-crest', 'open');
    await page.touchscreen.tap(195, 430);
    await expect(page.locator('.film')).not.toHaveAttribute('data-crest');
  } finally {
    await page.close();
  }
});

test('scroll moves through all five chapters and reverses on one canvas', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
  const canvas = await ready(page).locator('canvas').elementHandle();
  const chapters = ['identity', 'members', 'featured', 'notes', 'contact'];
  for (const id of [...chapters, ...chapters.slice(0, -1).reverse()]) {
    await page.locator('#' + id).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect(page.locator('.film')).toHaveAttribute('data-scene', id);
    await expect(page.locator('.pill-nav [aria-current]')).toHaveAttribute('href', '#' + id);
    await expect(page.locator('#' + id + ' :is(h1, h2)')).toBeInViewport();
    await expect(page.locator('#' + id + ' > :is(.shot, .intro)')).toHaveCSS('opacity', '1');
    expect(await canvas!.evaluate(el => el === document.querySelector('.loom canvas'))).toBe(true);
  }
});

test('home smooths the wheel while keeping reduced-motion scrolling native', async ({ page }) => {
  await page.route('**/models/silk.glb', route => route.abort());
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveClass(/\blenis\b/);
  const start = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 420);
  await expect(root).toHaveClass(/\blenis-smooth\b/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 350);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(root).not.toHaveClass(/\blenis\b/);
});

test('the public HTML and sitemap point at the canonical site', async ({ request }) => {
  const robots = await request.get('/robots.txt');
  const sitemap = await request.get('/sitemap.xml');
  expect(robots.ok() && sitemap.ok()).toBe(true);
  expect(await robots.text()).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`);
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  expect(urls).toEqual(Object.keys(pages).map(path => siteOrigin + path));
  for (const [path, metadata] of Object.entries(pages)) {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<title>${metadata.title}</title>`);
    expect(html).toContain(`<link rel="canonical" href="${siteOrigin}${path}"`);
    expect(html).toContain(`property="og:url" content="${siteOrigin}${path}"`);
    expect(html).toContain(`property="og:image" content="${siteOrigin}/scenes/share-card.jpg"`);
    if (path === '/') expect(html).toContain(`"sameAs":["${records.source}"]`);
  }
  const preview = await request.get('/scenes/share-card.jpg');
  expect(preview.headers()['content-type']).toContain('image/jpeg');
});

test('all three featured shots keep their rank, event and source together while scrolling', async ({ page }) => {
  await page.goto('/results/');
  const shots = page.locator('.screening-shot');
  const expected = [
    { title: records.spotlight.title, rank: records.spotlight.place, href: records.spotlight.source },
    ...records.featured.slice(0, 2).map(feature => ({
      title: feature.title,
      rank: records.events.find(event => event.source === feature.event)!.place,
      href: feature.event,
    })),
  ];
  await expect(shots).toHaveCount(expected.length);
  for (const index of [0, 1, 2, 1, 0]) {
    const shot = shots.nth(index);
    await shot.evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await expect(shot.getByRole('heading', { name: expected[index].title })).toBeInViewport();
    const rank = shot.locator('.projected-rank');
    await expect(rank).toHaveText('#' + expected[index].rank);
    expect(await rank.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(95);
    await expect(shot.locator(`a[href="${expected[index].href}"]`)).toBeInViewport();
  }
});

test('the archive includes all team standings and HTB placements', async ({ page }) => {
  await page.goto('/results/');
  const table = page.getByRole('table');
  for (const event of [...records.events, records.spotlight]) {
    const row = table.getByRole('row').filter({ has: page.locator(`a[href="${event.source}"]`) });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(event.place.toString());
    await expect(row).toContainText(event.points.toLocaleString('en-GB'));
  }
  for (const event of [...records.htb.competitions, ...records.htb.sessions]) {
    const result = page.locator('#all-results').getByText(event.title, { exact: true });
    await expect(result).toBeVisible();
    await expect(result.locator('xpath=ancestor::*[self::tr or self::li][1]')).toContainText('#' + event.place);
  }
  await expect(page.locator('#all-results')).not.toContainText('Global Ynov');
});

test('search and year combine and recover from an empty result', async ({ page }) => {
  await page.goto('/results/');
  const table = page.getByRole('table');
  const search = page.getByRole('searchbox');
  const year = page.getByRole('combobox', { name: /year/i });
  await search.fill('cScTf');
  await expect(table.locator('tbody tr')).toHaveCount(2);
  await year.selectOption('2025');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table).toContainText('2025');
  await search.fill('no matching competition');
  await expect(page.getByText(/no (matching |results|events)/i).first()).toBeVisible();
  await search.fill('');
  await year.selectOption({ index: 0 });
  await expect(table.locator('tbody tr')).toHaveCount(records.events.length + records.htb.competitions.length + 1);
});

test('field notes cover the featured event and link to the other routes', async ({ page }) => {
  await page.goto('/field-notes/');
  await expect(page.getByRole('main')).toContainText(/Cyber Apocalypse/i);
  await expect(page.locator('.recap-results')).toContainText(records.spotlight.points.toLocaleString('en-GB'));
  await expect(page.locator('.recap-links a').first()).toHaveAttribute('href', records.spotlight.source);
  await page.locator('nav a[href="/results/"]:visible').first().click();
  await expect(page).toHaveURL(/\/results\/$/);
});

test.describe('Touch layout', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('menu traps keyboard focus, restores it, and navigates to the roster', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await menu.tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Tab');
      await expect.poll(() => dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menu).toBeFocused();
    await menu.tap();
    await dialog.getByRole('link', { name: /members/i }).tap();
    await expect(page).toHaveURL(/#members$/);
    await expect(page.locator('#members h2')).toBeInViewport();
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
  });

  test('a vertical touch swipe scrolls past the cloth', async ({ page }) => {
    await page.goto('/');
    const cloth = page.locator('.grab');
    await expect(page.locator('.loom[data-ready]')).toBeVisible({ timeout: 20000 });
    const before = await page.evaluate(() => scrollY);
    await swipe(page, cloth, -8, -180);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 30);
  });

  test('touch navigation returns from field notes on the same canvas', async ({ page }) => {
    await page.goto('/');
    const canvas = await ready(page).locator('canvas').elementHandle();
    await page.getByRole('button',{name:'Menu',exact:true}).tap();
    await page.getByRole('dialog').getByRole('link',{name:'Field notes'}).tap();
    await expect(page.locator('#notes h2')).toBeFocused();
    await page.locator('#notes a[href="/field-notes/"]').tap();
    await expect(page.locator('.journal')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/#notes$/);
    await expect(page.locator('.film')).toHaveAttribute('data-scene', 'notes');
    await expect(page.locator('#notes h2')).toBeInViewport();
    expect(await canvas!.evaluate(el => el === document.querySelector('.loom canvas'))).toBe(true);
  });

  test('a tap opens the complete results on mobile', async ({ page }) => {
    await page.goto('/#featured');
    await page.getByRole('link', { name: 'Full results' }).tap();
    await expect(page.locator('#all-results')).toBeInViewport();
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 390);
  });

  test('a mobile profile opens from the roster and returns focus to its row', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/members/');
    const row = page.getByRole('link', { name: 'clay_cs' });
    const profile = page.getByRole('heading', { name: 'clay_cs' });
    await expect(profile).toBeHidden();
    await row.tap();
    await expect(page).toHaveURL(/#player-clay_cs$/);
    await expect(profile).toBeFocused();
    const panel = await page.locator('#player-clay_cs').boundingBox();
    const slide = await row.boundingBox();
    const next = await page.getByRole('link', { name: 'NITROGOD' }).boundingBox();
    expect(panel!.y).toBeGreaterThan(slide!.y + slide!.height);
    expect(next!.y).toBeGreaterThan(panel!.y + panel!.height);
    await page.getByRole('link', { name: 'All members' }).tap();
    await expect(page).toHaveURL(/\/members\/$/);
    await expect(profile).toBeHidden();
    await expect(row).toBeFocused();
  });
});

test('member jump links survive Back and the roster can be browsed with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const directoryLink = page.getByRole('link', { name: 'Full roster' });
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
  await page.locator('.pill-nav a[href="#members"]').press('Enter');
  await expect(page.locator('#members h2')).toBeFocused();
  await directoryLink.press('Enter');
  await expect(page).toHaveURL(/\/members\/$/);
  await expect(page.locator('.roster')).toHaveAttribute('data-light-table', '');
  await expect(page.locator('.profile[data-active]')).toHaveCount(0);
  const menu = page.getByRole('navigation', { name: 'Choose a member' });
  await expect(menu.getByRole('link', {name: 'lilmkt12'})).toHaveCount(0);
  const clay = menu.getByRole('link', { name: /clay_cs/ });
  await clay.click();
  await expect(page).toHaveURL(/\/members\/#player-clay_cs$/);
  await expect(clay).toHaveAttribute('aria-current', 'location');
  await expect(ready(page).locator('canvas')).toHaveCount(1);
  await clay.press('ArrowRight');
  const next = menu.getByRole('link', { name: /NITROGOD/ });
  await expect(next).toBeFocused();
  await expect(clay).toHaveAttribute('aria-current', 'location');
  await next.press('Enter');
  await expect(next).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('#player-nitrogod')).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/#player-clay_cs$/);
  await expect(clay).toHaveAttribute('aria-current', 'location');
  await page.goBack();
  await expect(page).toHaveURL(/\/members\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/#members$/);
  await expect(directoryLink).toBeInViewport();
});

test('a failed model download leaves working navigation and no dead cloth controls', async ({ page }) => {
  await page.route('**/models/*.glb', route => route.abort('failed'));
  await page.goto('/');
  await expect(hero(page)).toBeInViewport();
  await expect(page.locator('.grab')).toBeHidden();
  await page.locator('nav a[href="/results/"]:visible').first().click();
  await expect(page.locator('#all-results')).toBeVisible();
});

test('the missing-page route returns HTTP 404 and a working way home', async ({ page }) => {
  const response = await page.goto('/nonexistent-path/');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: /page missing/i })).toBeVisible();
  await page.getByRole('link', { name: /return to movrax60/i }).click();
  await expect(hero(page)).toBeInViewport();
});

test('wheel scrolling works both ways from a direct link to the results', async ({ page }) => {
  await page.goto('/#featured');
  await expect(ready(page)).toBeVisible({ timeout: 20000 });
  const results = page.locator('#featured');
  const distance = () => results.evaluate(el => el.getBoundingClientRect().top);
  await expect.poll(distance).toBeCloseTo(0, 0);
  await expect(page.locator('.film')).toHaveAttribute('data-scene', 'featured');
  await page.mouse.wheel(0, 360);
  await expect.poll(distance).toBeLessThan(-300);
  await page.mouse.wheel(0, -630);
  await expect.poll(distance).toBeGreaterThan(180);
  await expect(page.locator('#members')).not.toBeInViewport({ ratio: 0.5 });
});

test('scrolling the desktop light table keeps the open member selected', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 });
  const last = roster.at(-1)!;
  await page.goto('/members/#' + encodeURIComponent(last.id));
  const active = page.locator('.profile[data-active]');
  await expect(active).toHaveId(last.id);
  await page.mouse.wheel(0, -await page.evaluate(() => scrollY));
  await expect(page.getByRole('heading', { name: 'Members' })).toBeInViewport();
  await expect(active).toHaveId(last.id);
  await expect(page.getByRole('navigation', { name: 'Choose a member' }).getByRole('link')).toHaveCount(roster.length);
  const slide = page.locator('.slide-window').first();
  await slide.hover({ position: { x: 45, y: 38 } });
  await expect(slide).toHaveAttribute('style', /--light-x: [\d.]+%; --light-y: [\d.]+%/);
  await page.mouse.move(0, 0);
  await expect(slide).not.toHaveAttribute('style', /--light-/);
});

test('an early native jump gives the member heading focus when the scene attaches', async ({ page }) => {
  let attach!: () => void;
  const scripts = new Promise<void>(resolve => { attach = resolve; });
  await page.route('**/_next/static/**/*.js', async route => {
    await scripts;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('.film')).not.toHaveAttribute('data-loom');
    await page.locator('.pill-nav a[href="#members"]').press('Enter');
    await expect(page).toHaveURL(/#members$/);
  } finally {
    attach();
  }
  await expect(page.locator('#members h2')).toBeFocused({ timeout: 15000 });
});

test('the extended landing page leads to real content and ends at Contact', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const next = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Results' });
  await next.press('Enter');
  await expect(page.locator('#featured h2')).toBeFocused();
  await expect(page.locator('#featured .scene-link')).toHaveAttribute('href', '/results/#all-results');
  await expect(page.locator('.handles a').first()).toHaveAttribute('href', '/members/#' + roster[0].id);
  await expect(page.locator('#notes .scene-link').first()).toHaveAttribute('href', '/field-notes/');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact', exact: true }).press('Enter');
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator('#contact h2')).toBeFocused();
  await expect(page.locator('#contact a').filter({hasText: 'CTFtime'})).toHaveAttribute('href', records.source);
  await expect(page.locator('.film')).toHaveAttribute('data-scene', 'contact');
  await page.getByRole('link', { name: 'movrax60 home' }).press('Enter');
  await expect(hero(page)).toBeInViewport();
  const ranks = await page.locator('#standings tbody td:nth-of-type(2)').allTextContents();
  expect(ranks).toEqual(['#7', '#10', '#22', '#29', '#44', '#46']);
  expect(ranks.length).toBeLessThanOrEqual(10);
  const numericRanks = ranks.map(rank => Number(rank.slice(1)));
  expect(numericRanks).toEqual([...numericRanks].sort((a, b) => a - b));
  expect(numericRanks.every(rank => rank <= 50)).toBe(true);
  await expect(page.locator('#standings')).not.toContainText('Global Ynov');
  await expect(page.locator('#contact a[href="mailto:nicetrykiddo@movrax60.com"]')).toHaveText('Email');
  await expect(page.locator('.player-row')).toHaveCount(roster.length);
});
