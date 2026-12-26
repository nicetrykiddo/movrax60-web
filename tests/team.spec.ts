import { expect, test } from '@playwright/test';
import records from '../records.json' with { type: 'json' };
import { prepareRoster } from '../app/members/roster';
import { pages, siteOrigin } from '../app/site-metadata';

const roster = prepareRoster(records.members);

test('the homepage shows the best team results in order with direct links', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'movrax60' })).toHaveCSS(
    'text-transform',
    'none',
  );
  await expect(page.locator('#standings .rank')).toHaveText([
    '#7',
    '#8',
    '#10',
    '#22',
    '#29',
    '#44',
    '#46',
  ]);
  await expect(page.locator('#standings')).toContainText(
    'Global Ynov Partners CTF Challenge',
  );
  await expect(page.locator('#members li')).toHaveCount(roster.length);
  await expect(page.locator('#members .avatar')).toHaveCount(roster.length);
  await expect(page.locator('#contact a[href^="mailto:"]')).toHaveAttribute(
    'href',
    'mailto:nicetrykiddo@movrax60.com',
  );
  await expect(page.locator('.bar .external')).toHaveAttribute(
    'href',
    records.source,
  );
  await page.getByRole('link', { name: 'All results' }).click();
  await expect(page.locator('#all-results')).toBeVisible();
});

test('the website works at phone width without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 320, height: 740 },
  });
  try {
    for (const path of Object.keys(pages)) {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
      await expect(page.locator('canvas')).toHaveCount(0);
    }
    await page.goto('/');
    await page
      .getByRole('link', { name: 'nicetrykiddo', exact: false })
      .first()
      .click();
    await expect(page.locator('#player-nicetrykiddo')).toBeInViewport();
  } finally {
    await page.close();
  }
});

test('all direct member links resolve to the right handle and public profile', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { id, handle, label, profile } of roster) {
    const hash = '#' + encodeURIComponent(id);
    await page.goto('/members/' + hash);
    const member = page.locator(`[id=${JSON.stringify(id)}]`);
    await expect(member).toBeInViewport();
    await expect(member).toContainText(label);
    if (handle === 'nicetrykiddo') {
      await expect(member).toContainText('Captain');
      await expect(member).toContainText('Web · Rev · Pwn · OSINT');
    }
    if (profile)
      await expect(member.locator(`a[href="${profile}"]`)).toBeVisible();
  }
});

test('the roster accepts new members with just a name, bio and optional image', () => {
  const [newMember, fallback] = prepareRoster([
    {
      specialities: ['Web'],
      links: { Portfolio: 'https://example.org', About: '', Other: 'invalid' },
      name: 'Vera Tide',
      bio: 'I enjoy reversing challenges.',
      image: '/members/vera-tide.webp',
    },
    { handle: 'nightbell' },
  ]);
  expect(newMember).toMatchObject({
    id: 'player-vera-tide',
    specialities: ['Web'],
    links: [['Portfolio', 'https://example.org']],
    label: 'Vera Tide',
    bio: 'I enjoy reversing challenges.',
    image: '/members/vera-tide.webp',
  });
  expect(fallback.image).toBeFalsy();
  expect(() =>
    prepareRoster([{ name: 'Vera Tide' }, { handle: 'vera-tide' }]),
  ).toThrow(/distinct handle/);
});

test('the public HTML and sitemap point at the canonical site', async ({
  request,
}) => {
  const robots = await request.get('/robots.txt');
  const sitemap = await request.get('/sitemap.xml');
  expect(robots.ok() && sitemap.ok()).toBe(true);
  expect(await robots.text()).toContain(`Sitemap: ${siteOrigin}/sitemap.xml`);
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1],
  );
  expect(urls).toEqual(Object.keys(pages).map((path) => siteOrigin + path));
  for (const [path, metadata] of Object.entries(pages)) {
    const html = await (await request.get(path)).text();
    expect(html).toContain(`<title>${metadata.title}</title>`);
    expect(html).toContain(`<link rel="canonical" href="${siteOrigin}${path}"`);
    expect(html).toContain(`property="og:url" content="${siteOrigin}${path}"`);
    expect(html).toContain(
      `property="og:image" content="${siteOrigin}/scenes/share-card.jpg"`,
    );
    if (path === '/') expect(html).toContain(`"sameAs":["${records.source}"]`);
  }
  const preview = await request.get('/scenes/share-card.jpg');
  expect(preview.headers()['content-type']).toContain('image/jpeg');
});

test('the archive includes all team standings and HTB placements', async ({
  page,
}) => {
  await page.goto('/results/');
  const table = page.getByRole('table');
  for (const event of [...records.events, records.spotlight]) {
    const row = table
      .getByRole('row')
      .filter({ has: page.locator(`a[href="${event.source}"]`) });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(event.place.toString());
    await expect(row).toContainText(event.points.toLocaleString('en-GB'));
  }
  for (const event of [...records.htb.competitions, ...records.htb.sessions]) {
    const result = page
      .locator('#all-results')
      .getByText(event.title, { exact: true });
    await expect(result).toBeVisible();
    await expect(
      result.locator('xpath=ancestor::*[self::tr or self::li][1]'),
    ).toContainText('#' + event.place);
  }
});

test('search and year combine and recover from an empty result', async ({
  page,
}) => {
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
  await expect(
    page.getByText(/no (matching |results|events)/i).first(),
  ).toBeVisible();
  await search.fill('');
  await year.selectOption({ index: 0 });
  await expect(table.locator('tbody tr')).toHaveCount(
    records.events.length + records.htb.competitions.length + 1,
  );
});

test('the missing-page route returns HTTP 404 and a working way home', async ({
  page,
}) => {
  const response = await page.goto('/nonexistent-path/');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: /page missing/i }),
  ).toBeVisible();
  await page.getByRole('link', { name: /return to movrax60/i }).click();
  await expect(page.locator('.home h1')).toBeInViewport();
});
