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
