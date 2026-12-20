import records from '../../records.json';
import { pages } from '../site-metadata';
import { prepareRoster } from '../members/roster';

export const initial = {
  media: {
    shareImage: '/scenes/share-card.jpg',
  },
  general: {
    name: 'movrax60',
    captain: 'nicetrykiddo',
    source: records.source,
    checked: records.checked,
  },
  members: records.members as Array<
    Parameters<typeof prepareRoster>[0][number]
  >,
  events: records.events,
  spotlight: records.spotlight,
  contacts: records.contacts,
  seo: Object.entries(pages).map(([path, page]) => ({ path, ...page })),
};
export type Content = typeof initial;
export type Section = keyof Content;
export const titles: Record<Section, string> = {
  general: 'Team settings',
  media: 'Share image',
  members: 'Members',
  events: 'Competition results',
  spotlight: 'Spotlight event',
  contacts: 'Contact links',
  seo: 'Search & sharing',
};
export const fields: Record<Section, string[]> = {
  media: Object.keys(initial.media),
  general: ['name', 'captain', 'source', 'checked'],
  members: [
    'name',
    'handle',
    'bio',
    'image',
    'profile',
    'since',
    'focus',
    'otherTeams',
  ],
  events: ['title', 'source', 'year', 'place', 'points'],
  spotlight: Object.keys(records.spotlight),
  contacts: ['label', 'url'],
  seo: ['path', 'title', 'description'],
};
export const numeric = ['year', 'place', 'points', 'solved', 'challenges'];
export const labels: Record<string, string> = {
  shareImage: 'Social preview image',
  name: 'Display name',
  captain: 'Captain handle',
  source: 'Source URL',
  checked: 'Last verified',
  handle: 'Handle',
  bio: 'Biography',
  image: 'Image URL',
  profile: 'Profile URL',
  since: 'First listed',
  focus: 'Focus',
  otherTeams: 'Other teams (one per line)',
  place: 'Rank',
  report: 'Report URL',
  reportAuthor: 'Report author',
  url: 'Destination URL',
  path: 'Page path',
};
export function validate(input: unknown): asserts input is Content {
  if (!input || typeof input !== 'object')
    throw Error('Expected site settings.');
  const data = input as Content;
  for (const section of Object.keys(fields) as Section[]) {
    const collection = Array.isArray(initial[section]);
    const value = data[section];
    if (collection !== Array.isArray(value))
      throw Error('Invalid ' + titles[section]);
    const rows = Array.isArray(value) ? value : [value];
    for (const [i, row] of rows.entries()) {
      const problem = (key: string) =>
        Error(
          titles[section] +
            ' · entry ' +
            (i + 1) +
            ' · check ' +
            (labels[key] || key),
        );
      if (!row || typeof row !== 'object' || Array.isArray(row))
        throw problem('fields');
      for (const key of fields[section]) {
        const v = (row as Record<string, unknown>)[key];
        if (key === 'otherTeams') {
          if (
            v !== undefined &&
            !(Array.isArray(v) && v.every((s) => typeof s === 'string'))
          )
            throw problem(key);
        } else if (numeric.includes(key)) {
          if (
            typeof v !== 'number' ||
            !Number.isSafeInteger(v) ||
            v < (['points', 'solved'].includes(key) ? 0 : 1)
          )
            throw problem(key);
        } else {
          if (section === 'members' && v === undefined) continue;
          if (typeof v !== 'string') throw problem(key);
          if (
            !v.trim() &&
            section !== 'members' &&
            !['url', 'captain'].includes(key)
          )
            throw problem(key);
          if (
            v &&
            (section === 'media' ||
              ['source', 'report', 'url', 'image', 'profile', 'event'].includes(
                key,
              ))
          ) {
            if (
              (section === 'media' || key === 'image') &&
              /^\/(?!\/)[^\\\s]+$/.test(v)
            )
              continue;
            let url: URL;
            try {
              url = new URL(v);
            } catch {
              throw problem(key);
            }
            if (
              ![
                'https:',
                'http:',
                ...(key === 'url' ? ['mailto:'] : []),
              ].includes(url.protocol)
            )
              throw problem(key);
          }
        }
      }
    }
  }
  prepareRoster(data.members);
  const urls = new Set(data.events.map((e) => e.source));
  if (urls.size !== data.events.length || urls.has(data.spotlight.source))
    throw Error('Each competition needs a distinct source URL.');
  if (
    !/\b\d{4}$/.test(data.spotlight.date) ||
    data.spotlight.solved > data.spotlight.challenges
  )
    throw Error('Check the spotlight date (month and year) and solved count.');
  if (
    data.seo.length !== Object.keys(pages).length ||
    Object.keys(pages).some((p) => !data.seo.some((s) => s.path === p))
  )
    throw Error('Each public page needs search settings.');
}
