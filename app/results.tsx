import { ArrowUpRight } from 'lucide-react';
import records from '../records.json';
import { stops } from '../flag-track';

const star = records.spotlight;
// The home film has one spotlight and four curated stops. The complete
// event history lives in records.events and can grow independently.
const featured = records.featured.slice(0, stops.length - 4);
const number = (n: number) => n.toLocaleString('en-GB');
export const editions = [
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
    report: star.report,
  },
  ...featured.map((f) => {
    const e = records.events.find((event) => event.source === f.event)!;
    return {
      name: f.title,
      metric:
        f.metric === 'points'
          ? number(e.points) + ' points'
          : '#' + e.place + ' of ' + number(f.field!) + ' teams',
      line: f.metric === 'points' ? 'Team score' : number(e.points) + ' points',
      date: f.date,
      source: e.source,
      report: '',
    };
  }),
];
export function Result({ index }: { index: number }) {
  const event = editions[index];
  return (
    <>
      <p className="eyebrow">
        Results <span>/</span> 0{index + 1} of{' '}
        {String(editions.length).padStart(2, '0')}
      </p>
      <h2>{event.name}</h2>
      <p className="result-stat">{event.metric}</p>
      <p className="result-line">{event.line}</p>
      <p className="result-meta">
        {event.report ? 'Player-reported placement · ' : ''}
        {event.date}
      </p>
      <div className="film-actions">
        {event.report && (
          <a className="action glass" href={event.report}>
            Player profile <ArrowUpRight />
          </a>
        )}
        <a
          className={event.report ? 'quiet-link' : 'action glass'}
          href={event.source}
        >
          {event.report ? 'Event page' : 'Scoreboard'} <ArrowUpRight />
        </a>
      </div>
    </>
  );
}
