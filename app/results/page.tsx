import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { editions } from '../results';
import { ResultsTable } from './table';
import { Beam } from './beam';
import { pageMetadata } from '../site-metadata';

export const metadata = pageMetadata('/results/');

export default function ResultsPage() {
  return (
    <main id="main" className="result-room">
      <div className="screening">
        <div className="projection-set" aria-hidden="true">
          <div className="projector">
            <Beam />
            <div className="projection-exposure" />
          </div>
        </div>
        {editions.map((event, i) => (
          <section className="screening-shot" key={event.name}>
            <div className="projection-copy">
              <div className="projection-caption">
                {i === 0 && <h1 className="eyebrow">CTF Results</h1>}
                <p className="film-count" aria-label={`Featured result ${i + 1} of ${editions.length}`}>
                  {String(i + 1).padStart(2, '0')} / {String(editions.length).padStart(2, '0')}
                </p>
              </div>
              <p className="projected-rank">
                <span className="rank-print">
                  {event.metric.split(' ')[0]}
                  <span className="rank-register" data-frame={event.metric.split(' ')[0]} aria-hidden="true" />
                </span>
              </p>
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
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
            <a className="skip-results" href="#all-results">
              All results <ArrowDown size={15} aria-hidden="true" />
            </a>
          </section>
        ))}
      </div>
      <ResultsTable />
    </main>
  );
}
