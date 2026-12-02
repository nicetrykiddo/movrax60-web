import { SaltTitle } from '../title-type';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import records from '../../records.json';
import { pageMetadata } from '../site-metadata';
export const metadata = pageMetadata('/field-notes/');
export default function Notes() {
  const event = records.spotlight;
  return (
    <main id="main" className="journal">
      <header className="scene-banner salt-cover">
        <div className="salt-plate" aria-hidden="true" />
        <p className="eyebrow">Field Notes</p>
        <h1><SaltTitle text={event.edition} /></h1>
        <p className="edition-caption">{event.organizer} <span aria-hidden="true">·</span> {event.date}</p>
      </header>
      <article className="recap" id="recap" aria-labelledby="recap-title">
        <header className="recap-intro" data-note-reveal>
          <h2 id="recap-title">{event.title}</h2>
          <p>
            movrax60 solved all {event.challenges} challenges in the 2026 Cyber Apocalypse.{' '}
            The player report records {event.points.toLocaleString('en-GB')}{' '}
            points and a seventh-place finish overall.
          </p>
        </header>
        <dl className="recap-results" data-note-reveal>
          <div><dt>Overall</dt><dd>#{event.place}</dd></div>
          <div><dt>Challenges solved</dt><dd>{event.solved}<span>/{event.challenges}</span></dd></div>
          <div><dt>Points</dt><dd>{event.points.toLocaleString('en-GB')}</dd></div>
        </dl>
        <footer className="recap-links" data-note-reveal>
          <a className="source-link" href={event.report}>
            Player report <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <a className="source-link" href={event.source}>
            Event page <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <Link className="source-link" href="/results/">
            CTF Results <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </footer>
      </article>
    </main>
  );
}
