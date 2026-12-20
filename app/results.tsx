import type { Content } from './admin/model';
import data from '../records.json' with { type: 'json' };

const { htb } = data;

export type Result = {
  title: string;
  place: number;
  year?: number;
  points?: number;
  source?: string;
  platform: string;
};

export function archive(records: Content): Result[] {
  const event = records.spotlight;
  const year = Number(event.date.split(/\s+/).at(-1));
  return [
    {
      title: event.edition
        ? event.title + ' CTF ' + year + ': ' + event.edition
        : event.title,
      year,
      place: event.place,
      points: event.points,
      source: event.source,
      platform: event.organizer,
    },
    ...htb.competitions.map((entry) => ({
      ...entry,
      platform: 'Hack The Box',
    })),
    ...records.events.map((entry) => ({ ...entry, platform: 'CTFtime' })),
  ];
}

export function highlights(records: Content) {
  return archive(records)
    .filter(({ place }) => place > 0 && place <= 50)
    .sort((a, b) => a.place - b.place || a.title.localeCompare(b.title))
    .slice(0, 10);
}

export const sessions: Result[] = htb.sessions.map((entry) => ({
  ...entry,
  platform: 'Hack The Box',
}));
