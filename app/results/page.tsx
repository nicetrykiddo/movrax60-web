import type { Metadata } from 'next';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { editions } from '../results';
import { ResultsTable } from './table';
import { Beam } from './beam';

export const metadata: Metadata = { title: 'CTF Results — movrax60' };

export default function ResultsPage() {
  return (
    <main id="main" className="result-room">
      <header className="scene-banner screening">
        <div className="projector scene-photo" aria-hidden="true"><Beam /></div>
        <p className="eyebrow">Competition archive</p>
        <h1>CTF Results</h1>
      </header>
      <section className="featured-results linen" aria-label="Featured results">
        <p className="eyebrow">Featured results</p>
        {editions.map((event) => {
          const [rank, ...description] = event.metric.split(' ');
          return (
            <article className="screening-shot" key={event.name}>
              <h2>{event.name}</h2>
              <p className="shot-score">
                <span className="projected-rank">{rank}</span> {description.join(' ')}
              </p>
              <a className="source-link" href={event.report || event.source}>
                {event.report ? 'Player report' : 'Scoreboard'}{' '}
                <ArrowUpRight size={15} />
              </a>
            </article>
          );
        })}
        <a className="source-link skip-results" href="#all-results">
          All results <ArrowDown size={15} />
        </a>
      </section>
      <ResultsTable />
    </main>
  );
}
