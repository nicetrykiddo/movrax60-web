import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { prepareRoster } from './members/roster';
import type { ReactNode } from 'react';

import { stops } from '../flag-track';
import records from '../records.json';
import { Masthead } from './masthead';
import { ProofTitle, SaltTitle, TitleWords } from './title-type';
import { BrandMark } from './brand';
import { pageMetadata, pages, siteOrigin } from './site-metadata';
import './opening.css';
import './home-sections.css';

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
    >
      <div className="readout">{children}</div>
    </section>
  );
}
export default function HomePage() {
  const event = records.spotlight;
  const players = prepareRoster(records.members).slice(0, 3);

  return (
    <main className="home" id="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(team).replace(/</g, '\\u003c') }} />
      <div className="film">
        <div className="film-viewport">
          <div className="studio-backdrop" aria-hidden="true" />
          <div className="ravine-stage" aria-hidden="true">
            <picture>
              <source media="(max-width: 729px) and (orientation: portrait)" srcSet="/scenes/ravine-portrait.webp" />
              <img src="/scenes/ravine-entry.webp" alt="" width={2240} height={1260} fetchPriority="high" />
            </picture>
            <img className="ravine-exit" src="/scenes/ravine-featured.webp" alt="" width={1880} height={1058} decoding="async" />
          </div>
          <div className="stage-fallback" aria-hidden="true" />
          <div className="studio-dust" aria-hidden="true" />
          <Stop index={0}>
            <h1 tabIndex={-1}><Masthead /></h1>
            <a className="opening-next" href="#featured" aria-label="Featured result"><ArrowDown aria-hidden="true" /></a>
          </Stop>
          <div className="opening-stage">
            <button className="crest-toggle" type="button" aria-label="Reveal the crest" aria-expanded="false" aria-controls="crest-turn">
              <svg className="crest-glint" viewBox="0 0 48 48" aria-hidden="true">
                <path d="M23 7c.9 10.7 3.5 13.2 13 14-9.5 1-12.1 3.1-13 14-.9-10.9-3.5-13-13-14 9.5-.8 12.1-3.3 13-14Z" />
                <path d="M37 28c.4 4 1.6 5.3 5.7 5.7-4.1.4-5.3 1.7-5.6 5.7-.4-4-1.5-5.3-5.6-5.7 4.1-.4 5.2-1.7 5.5-5.7Z" />
                <circle cx="36.5" cy="9" r="1.2" />
              </svg>
            </button>
            <div className="crest-turn" id="crest-turn" role="group" aria-label="Rotate the mascot" tabIndex={0} hidden />
            <p className="crest-status" role="status" />
          </div>
          <Stop index={1}>
            <h2 tabIndex={-1}><TitleWords text={event.title} /></h2>
            <p className="feature-result"><strong>#{event.place}</strong> overall <span aria-hidden="true">·</span> {event.solved}/{event.challenges} solved</p>
            <Link className="scene-link" href="/results/">CTF Results <ArrowUpRight aria-hidden="true" /></Link>
          </Stop>
          <button className="grab" type="button" aria-hidden="true" tabIndex={-1} />
        </div>
        <div className="opening-shutter" aria-hidden="true" hidden>
          <div className="shutter-light" />
          <div className="shutter-lockup"><BrandMark stitch /></div>
        </div>
      </div>

      <section className="home-members" aria-labelledby="home-members-title">
        <header className="home-scene-heading" data-home-reveal>
          <h2 id="home-members-title"><ProofTitle>Members</ProofTitle></h2>
          <Link className="scene-link" href="/members/">Full roster <ArrowUpRight aria-hidden="true" /></Link>
        </header>
        <ul className="home-portraits">
          {players.map(player => (
            <li key={player.id} data-home-reveal>
              <Link href={'/members/#' + encodeURIComponent(player.id)}>
                <div className="portrait-window">
                  <img src={player.image} width={768} height={576} alt="" loading="lazy" decoding="async" />
                </div>
                <span>{player.label}<ArrowUpRight aria-hidden="true" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-notes" aria-labelledby="home-notes-title">
        <picture className="notes-image" aria-hidden="true">
          <source media="(max-width: 729px)" srcSet="/scenes/salt-small.webp" />
          <img src="/scenes/salt-hd.webp" width={1920} height={1080} alt="" loading="lazy" decoding="async" />
        </picture>
        <div className="home-note-copy" data-home-reveal>
          <h2 id="home-notes-title"><SaltTitle text={event.edition} /></h2>
          <Link className="scene-link" href="/field-notes/">Read the recap <ArrowUpRight aria-hidden="true" /></Link>
        </div>
      </section>

      <footer className="home-contact" id="contact" aria-labelledby="home-contact-title">
        <div className="contact-copy" data-home-reveal>
          <h2 id="home-contact-title" tabIndex={-1}>Contact</h2>
          <div className="home-contact-links">
            <a className="scene-link" href={records.source}>CTFtime <ArrowUpRight aria-hidden="true" /></a>
            {records.contacts.filter(({ url }) => url).map(({ label, url }) => (
              <a className="scene-link" href={url} key={label}>{label} <ArrowUpRight aria-hidden="true" /></a>
            ))}
          </div>
        </div>
        <picture className="contact-crest" aria-hidden="true">
          <source media="(max-width: 729px)" srcSet="/scenes/ravine-crest-portrait.webp" />
          <img src="/scenes/ravine-crest.webp" width={1840} height={1035} alt="" loading="lazy" decoding="async" />
        </picture>
        <picture className="contact-water" aria-hidden="true">
          <source media="(max-width: 729px)" srcSet="/scenes/ravine-crest-portrait.webp" />
          <img src="/scenes/ravine-crest.webp" width={1840} height={1035} alt="" loading="lazy" decoding="async" />
        </picture>
        <a className="return-top" href="#top" aria-label="Return to the flag"><ArrowUp aria-hidden="true" /></a>
      </footer>
    </main>
  );
}
