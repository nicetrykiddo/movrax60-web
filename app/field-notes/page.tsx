import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import records from '../../records.json';
export const metadata: Metadata = { title: 'Field Notes — movrax60' };
export default function Notes() {
  const event = records.spotlight;
  return (
    <main id="main" className="journal">
      <header className="salt-cover">
        <div className="salt-plate" aria-hidden="true" />
        <div className="salt-title">
          <h1 className="eyebrow">Field Notes</h1>
          <p>{event.date} · Competition recap</p>
          <h2>The Salt Crown</h2>
          <a className="source-link" href="#recap">
            Read the recap <ArrowDown size={16} />
          </a>
        </div>
      </header>
      <article className="recap" id="recap">
        <p className="eyebrow">
          {event.organizer} / {event.date}
        </p>
        <h2>{event.title}</h2>
        <p>
          movrax60 solved all {event.challenges} challenges in The Salt Crown,
          the 2026 edition of Hack The Box’s Cyber Apocalypse.
        </p>
        <p>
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
