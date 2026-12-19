import type { Content } from './admin/model';
import data from '../records.json' with { type: 'json' };

export function getEditions(records: Content) {
  const star = records.spotlight;
  const featured = records.featured.slice(0, 2);
  const number = (n: number) => n.toLocaleString('en-GB');
  return [
    {
      name: star.title,
      metric: '#' + star.place + ' overall',
      line:
        star.solved +
        ' / ' +
        star.challenges +
        ' solved · ' +
        number(star.points) +
        ' points',
      date: star.organizer + ' · ' + star.edition,
      source: star.source,
      platform: star.organizer,
    },
    ...featured.map((f) => {
      const e = records.events.find((event) => event.source === f.event)!;
      return {
        name: f.title,
        metric:
          f.metric === 'points'
            ? number(e.points) + ' points'
            : '#' + e.place + ' of ' + number(f.field!) + ' teams',
        line:
          f.metric === 'points' ? 'Team score' : number(e.points) + ' points',
        date: f.date,
        source: e.source,
        platform: 'CTFtime',
      };
    }),
  ];
}

export type Result = {
  title: string;
  place: number;
  year?: number;
  points?: number;
  source?: string;
  platform: string;
};

type Entry = Omit<Result, 'platform'>;
const { htb } = data as typeof data & {
  htb?: { competitions?: Entry[]; sessions?: Entry[] };
};

export function archive(records: Content): Result[] {
  const event = records.spotlight;
  const year = Number(event.date.split(/\s+/).at(-1));
  return [
    {
      title: event.title,
      year,
      place: event.place,
      points: event.points,
      source: event.source,
      platform: event.organizer,
    },
    ...(htb?.competitions ?? []).map((entry) => ({
      ...entry,
      platform: 'Hack The Box',
    })),
    ...records.events.map((entry) => ({ ...entry, platform: 'CTFtime' })),
  ];
}

export const sessions: Result[] = (htb?.sessions ?? []).map((entry) => ({
  ...entry,
  platform: 'Hack The Box',
}));

export function recap(records: Content) {
  const e = records.spotlight;
  return (
    records.note.recap ||
    `#${e.place} overall · ${e.solved}/${e.challenges} solved · ${e.points.toLocaleString('en-GB')} points`
  );
}
