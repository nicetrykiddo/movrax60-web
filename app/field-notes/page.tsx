import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import Link from 'next/link';
import { recap } from '../results';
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
        </div>
        <div className="recap-body recap-results">
          <p>{recap(records)}</p>
          <footer className="recap-links">
            <a className="source-link" href={event.source}>
              {event.organizer} <ArrowUpRight size={15} />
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
