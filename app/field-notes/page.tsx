import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import records from '../../records.json';
export const metadata: Metadata = { title: 'Field Notes — movrax60' };
export default function Notes() {
  const event = records.spotlight;
  return (
    <main id="main" className="journal">
      <header className="scene-banner salt-cover">
        <div className="salt-plate" aria-hidden="true" />
        <p className="eyebrow">Field Notes</p>
        <h1>The Salt Crown</h1>
        <p className="edition-caption">{event.organizer} · {event.edition}</p>
      </header>
      <article className="recap linen" id="recap">
        <p className="eyebrow">Event recap</p>
        <h2>{event.title}</h2>
        <p>
          movrax60 solved all {event.challenges} challenges in the 2026 Cyber Apocalypse.{' '}
          The player report records {event.points.toLocaleString('en-GB')}{' '}
          points and a seventh-place finish overall.
        </p>
        <footer>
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
      </article>
    </main>
  );
}
