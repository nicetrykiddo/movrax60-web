import { test, expect } from '@playwright/test';
import { route, stops } from '../flag-track';
import chapters from '../chapters.json' with { type: 'json' };

test('inserting or removing a chapter leaves the other stops intact', () => {
  const added = {
    id: 'lab',
    label: 'Lab',
    href: '/lab/',
    z: 3,
    sound: 'homeAudio',
  };
  const inserted = route([chapters[0], added, ...chapters.slice(1)]);
  expect(inserted[1]).toEqual(added);
  expect(route(inserted.filter((s) => s.id !== 'lab'))).toEqual(stops);
  expect(
    route(chapters.filter((s) => s.id !== 'members')).map((s) => s.id),
  ).toEqual(stops.filter((s) => s.id !== 'members').map((s) => s.id));
  expect(() => route([...chapters, added])).toThrow();
  expect(() =>
    route([...chapters, { ...added, id: 'identity', z: -75 }]),
  ).toThrow();
});

test('navigation and rendered sections follow the same configuration', async ({
  page,
}) => {
  await page.goto('/');
  expect(
    await page
      .locator('.chapter')
      .evaluateAll((nodes) => nodes.map((n) => n.id)),
  ).toEqual(stops.map((s) => s.id));
  expect(
    await page
      .locator('.pill-nav a')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href'))),
  ).toEqual(stops.map((s) => '#' + s.id));
});

test('compressed meshes retain texture coordinates and normals', async ({
  request,
}) => {
  for (const name of ['arcade', 'silk', 'tower']) {
    const res = await request.get('/models/' + name + '.glb');
    expect(res.ok()).toBe(true);
    const bytes = await res.body();
    const model = JSON.parse(
      bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
    );
    for (const mesh of model.meshes)
      for (const part of mesh.primitives) {
        const a = part.attributes;
        const count = model.accessors[a.POSITION].count;
        expect(model.accessors[a.TEXCOORD_0].count).toBe(count);
        expect(model.accessors[a.NORMAL].count).toBe(count);
      }
  }
});

test('the terrain and stone load and render without shader errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /shader|webgl/i.test(message.text()))
      errors.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const end = '#' + stops[stops.length - 1].id;
  await page.goto('/' + end);
  await expect(
    page.locator('.loom[data-range][data-arcade][data-towers]'),
  ).toBeVisible({ timeout: 25000 });
  await expect(page.locator(end + ' h2')).toBeInViewport();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  expect(errors).toEqual([]);
});
