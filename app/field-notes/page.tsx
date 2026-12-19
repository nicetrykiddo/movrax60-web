import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
export const generateMetadata = () => publicMetadata('/field-notes/');
export default async function Notes() {
  const { content: records } = await getSnapshot();
  const event = records.spotlight;
  return (
    <main id="main" className="journal">
      <header className="scene-banner salt-cover">
        <h1>{records.note.title}</h1>
        <p className="edition-caption">
          {event.organizer} · {event.date}
        </p>
      </header>
      <article className="recap linen" id="recap">
        <div className="recap-heading">
          <h2>{event.title}</h2>
          <p className="report-credit">Player report by {event.reportAuthor}</p>
        </div>
        <div className="recap-body recap-results">
          <p>
            {records.note.recap ||
              `${records.general.name} solved ${event.solved} of ${event.challenges} challenges in ${event.title}, scored ${event.points.toLocaleString('en-GB')} points and placed #${event.place} overall.`}
          </p>
          <footer className="recap-links">
            <a className="source-link" href={event.report}>
              Player report <ArrowUpRight size={15} />
            </a>
            <a className="source-link" href={event.source}>
              Event page <ArrowUpRight size={15} />
            </a>
            <Link className="source-link" href="/results/">
              CTF Results →
            </Link>
          </footer>
        </div>
      </article>
    </main>
  );
}
