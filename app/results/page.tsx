import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import { ArrowUpRight } from 'lucide-react';
import { archive, getEditions, sessions } from '../results';
import { ResultsTable } from './table';

export const generateMetadata = () => publicMetadata('/results/');

export default async function ResultsPage() {
  const { content: records } = await getSnapshot();
  const editions = getEditions(records);
  return (
    <main id="main" className="result-room">
      <div className="archive-head">
        <h1>CTF Results</h1>
        <a className="scene-link" href="#all-results">
          All results <ArrowUpRight size={16} />
        </a>
      </div>
      <div className="screening">
        {editions.map((event) => (
          <section className="screening-shot" key={event.source}>
            <p className="shot-date">{event.date}</p>
            <p className="projected-rank">{event.metric.split(' ')[0]}</p>
            <h2>{event.name}</h2>
            <p className="shot-score">
              {event.metric.split(' ').slice(1).join(' ')} · {event.line}
            </p>
            <a className="source-link" href={event.source}>
              {event.platform}
              <ArrowUpRight size={15} />
            </a>
          </section>
        ))}
      </div>
      <ResultsTable events={archive(records)} sessions={sessions} />
    </main>
  );
}
