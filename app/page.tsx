import { ArrowDownRight, ArrowUp, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

import { filmCycle, stops } from '../flag-track';
import records from '../records.json';
import { BrandMark } from './brand';
import { pageMetadata, pages, siteOrigin } from './site-metadata';
import './opening.css';

export const metadata = pageMetadata('/');

const homeUrl = siteOrigin + '/';
const team = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', url: homeUrl, name: 'movrax60', publisher: { '@id': homeUrl + '#team' } },
    {
      '@type': 'Organization',
      '@id': homeUrl + '#team',
      url: homeUrl,
      name: 'movrax60',
      logo: siteOrigin + '/scenes/team-logo.webp',
      description: pages['/'].description,
      sameAs: [records.source],
    },
  ],
};

function Stop({ index, children }: { index: number; children: ReactNode }) {
  const stop = stops[index];
  return (
    <section
      className="film-stop"
      id={stop.id}
      data-stop={index}
      style={{ '--at': stop.at } as CSSProperties}
    >
      <div className="readout">{children}</div>
    </section>
  );
}
export default function HomePage() {
  return (
    <div className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(team).replace(/</g, '\\u003c') }} />
      <main
        className="film"
        id="main"
        style={{ '--cycle': filmCycle } as CSSProperties}
      >
        <div className="studio-backdrop" aria-hidden="true" />
        <picture className="satin-plate" aria-hidden="true">
          <source media="(max-width: 729px) and (orientation: portrait)" srcSet="/scenes/satin-stage-portrait.webp" />
          <img src="/scenes/satin-stage.webp" alt="" width={1440} height={810} fetchPriority="high" />
        </picture>
        <div className="stage-fallback" aria-hidden="true" />
        <div className="studio-dust" aria-hidden="true" />
        <Stop index={0}>
          <h1 tabIndex={-1}>movrax60</h1>
          <div className="opening-caption">
            <p>International CTF team</p>
            <p aria-hidden="true">The team crest</p>
          </div>
        </Stop>
        <div className="opening-stage">
          <button className="crest-toggle" type="button" aria-label="Reveal the crest" aria-expanded="false" aria-controls="crest-turn">
            <svg className="crest-glint" viewBox="0 0 48 48" aria-hidden="true">
              <path d="M23 7c.9 10.7 3.5 13.2 13 14-9.5 1-12.1 3.1-13 14-.9-10.9-3.5-13-13-14 9.5-.8 12.1-3.3 13-14Z" />
              <path d="M37 28c.4 4 1.6 5.3 5.7 5.7-4.1.4-5.3 1.7-5.7 5.7-.4-4-1.5-5.3-5.6-5.7 4.1-.4 5.2-1.7 5.6-5.7Z" />
              <circle cx="36.5" cy="9" r="1.2" />
            </svg>
          </button>
          <div
            className="crest-turn"
            id="crest-turn"
            role="group"
            aria-label="Rotate the mascot"
            tabIndex={0}
            hidden
          />
          <p className="crest-status" role="status" />
        </div>
        <Stop index={1}>
          <p className="eyebrow">The flag</p>
          <h2 tabIndex={-1}>Silk and copper</h2>
          <a className="action" href="#team">
            Meet the team <ArrowDownRight />
          </a>
        </Stop>
        <Stop index={2}>
          <p className="eyebrow">
            Members <span>/</span> {records.members.length} players
          </p>
          <h2 tabIndex={-1}>Meet the team</h2>
          <p className="lede">Players across time zones.</p>
          <Link className="action" href="/members/">
            Open Members <ArrowUpRight />
          </Link>
        </Stop>
        <Stop index={3}>
          <p className="eyebrow">Contact</p>
          <h2 tabIndex={-1}>Get in touch.</h2>
          <p className="lede">CTF invites, collaborations and hellos.</p>
          <a className="action" href={records.source}>
            Find us on CTFtime <ArrowUpRight />
          </a>
          <ul className="contact-links">
            {records.contacts.map(({ label, url }) => (
              <li key={label}>
                {url ? <a href={url}>{label} ↗</a> : <span>{label}</span>}
              </li>
            ))}
          </ul>
          {records.contacts.some((c) => !c.url) && (
            <small className="pending">More links coming soon</small>
          )}
        </Stop>
        <button
          className="grab"
          type="button"
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className="film-foot">
          <a className="advance" href="#contact">
            Contact <ArrowDownRight />
          </a>
          <a className="return-top" href="#top">
            <ArrowUp /> Return to the flag
          </a>
        </div>
        <div className="opening-shutter" aria-hidden="true" hidden>
          <div className="shutter-light" />
          <div className="shutter-lockup"><BrandMark /><span>movrax60</span></div>
        </div>
      </main>
    </div>
  );
}
