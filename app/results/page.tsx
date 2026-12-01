import type { Metadata } from 'next';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { editions } from '../results';
import { ResultsTable } from './table';
import { Beam } from './beam';
import { ProjectionMotion } from './motion';

export const metadata: Metadata = { title: 'CTF Results — movrax60' };

export default function ResultsPage() {
  return (
    <main id="main" className="result-room">
      <div className="screening">
        <div className="projection-set" aria-hidden="true">
          <div className="projector">
            <Beam />
          </div>
        </div>
        {editions.map((event, i) => (
          <section className="screening-shot" key={event.name}>
            <div className="projection-copy">
              {i === 0 ? (
                <h1 className="eyebrow">CTF Results</h1>
              ) : (
                <p className="eyebrow">CTF Results</p>
              )}
              <div className="film-count">
                <span>0{i + 1}</span> / 03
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
      <ResultsTable />
      <ProjectionMotion />
    </main>
  );
}
