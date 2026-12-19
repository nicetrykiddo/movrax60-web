import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { getEditions } from '../results';
import { ResultsTable } from './table';

export const generateMetadata = () => publicMetadata('/results/');

export default async function ResultsPage() {
  const { content: records } = await getSnapshot();
  const editions = getEditions(records);
  const events = [
    {
      ...records.spotlight,
      year: Number(records.spotlight.date.split(/\s+/).at(-1)),
    },
    ...records.events,
  ];
  return (
    <main id="main" className="result-room">
      <div className="screening">
        {editions.map((event, i) => (
          <section className="screening-shot" key={i}>
            <div className="projection-copy">
              <div className="reel-heading">
                {i === 0 ? (
                  <h1 className="eyebrow">CTF Results</h1>
                ) : (
                  <p className="eyebrow">CTF Results</p>
                )}
                <div className="film-count">
                  <span>0{i + 1}</span> /{' '}
                  {String(editions.length).padStart(2, '0')}
                </div>
              </div>
              <p className="projected-rank">{event.metric.split(' ')[0]}</p>
              <h2>{event.name}</h2>
              <p className="shot-score">
                {event.metric.split(' ').slice(1).join(' ')} · {event.line}
              </p>
              <p className="shot-date">
                {event.date}
                {event.report && ' · Player-reported'}
              </p>
              <a className="source-link" href={event.report || event.source}>
                {event.report ? 'Player report' : 'Scoreboard'}{' '}
                <ArrowUpRight size={15} />
              </a>
            </div>
            <a className="skip-results" href="#all-results">
              Skip to all results <ArrowDown size={15} />
            </a>
          </section>
        ))}
      </div>
      <ResultsTable events={events} />
    </main>
  );
}
