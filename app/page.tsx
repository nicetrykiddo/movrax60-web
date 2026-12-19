import type { ReactNode } from 'react';
import { getSnapshot } from './admin/storage';
import { publicMetadata } from './public-content';
import { ArrowUpRight, ArrowDown, Box, X } from 'lucide-react';
import Link from 'next/link';
import { Lineup } from './lineup';
import { ResultsTable } from './results/table';
import { Masthead } from './masthead';
import { prepareRoster } from './members/roster';
import { highlights, recap } from './results';
import './opening.css';
import { stops, destination } from '../flag-track';
import { siteOrigin } from './site-metadata';

export const generateMetadata = () => publicMetadata('/');

const homeUrl = siteOrigin + '/';
export default async function HomePage() {
  const { content: records } = await getSnapshot();
  const players = prepareRoster(records.members);
  const event = records.spotlight;
  const team = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        url: homeUrl,
        name: records.general.name,
        publisher: { '@id': homeUrl + '#team' },
      },
      {
        '@type': 'Organization',
        '@id': homeUrl + '#team',
        url: homeUrl,
        name: records.general.name,
        logo: siteOrigin + '/scenes/team-logo.webp',
        description: records.seo.find((page) => page.path === '/')!.description,
        sameAs: [records.general.source],
      },
    ],
  };

  const sections: Record<string, ReactNode> = {
    identity: (
      <>
        <div className="intro">
          <h1
            aria-label={records.general.name}
            style={{
              fontSize:
                records.general.name.length > 8
                  ? `min(${128 / records.general.name.length}vw, 23svh)`
                  : undefined,
            }}
          >
            <Masthead name={records.general.name} />
          </h1>
          <p className="team-label">International CTF team</p>
          <picture className="stage-fallback" aria-hidden="true">
            <source
              media="(orientation: portrait)"
              srcSet={records.media.portraitImage}
            />
            <img src={records.media.openingImage} alt="" fetchPriority="high" />
          </picture>
          <div className="opening-stage">
            <button
              type="button"
              className="crest-toggle"
              aria-label="Reveal the crest"
              aria-controls="crest-turn"
              aria-expanded="false"
            >
              <Box size={17} />
              <X size={17} />
            </button>
            <div
              role="group"
              id="crest-turn"
              className="crest-turn"
              aria-label="Rotate the mascot"
              tabIndex={0}
              hidden
            />
            <p className="crest-status" role="status" />
          </div>
          <div className="grab" aria-hidden="true" />
          <a
            className="highlight"
            href={destination('featured') ?? '/results/'}
            aria-label="Featured result"
          >
            <span className="match">
              <small>
                {event.organizer} · {event.date}
              </small>
              <strong>{event.title}</strong>
            </span>
            <span>
              <small>Overall</small>
              <strong>#{event.place}</strong>
            </span>
            <span>
              <small>Solved</small>
              <strong>
                {event.solved}
                <em> / {event.challenges}</em>
              </strong>
            </span>
            <span>
              <small>Points</small>
              <strong>{event.points.toLocaleString('en-GB')}</strong>
            </span>
            <span className="result-jump">
              Results <ArrowDown size={17} />
            </span>
          </a>
        </div>
      </>
    ),
    members: (
      <>
        <div className="shot">
          <div className="caption">
            <p className="eyebrow">{players.length} players</p>
            <h2>Members</h2>
            <Lineup players={players} captain={records.general.captain} />
            <Link className="scene-link" href="/members/">
              Full roster <ArrowUpRight />
            </Link>
          </div>
        </div>
      </>
    ),
    featured: (
      <>
        <div className="shot">
          <div className="caption">
            <h2>Results</h2>
            <ResultsTable events={highlights(records)} compact />
            <Link className="scene-link" href="/results/#all-results">
              Full results <ArrowUpRight />
            </Link>
          </div>
        </div>
      </>
    ),
    notes: (
      <>
        <div className="shot">
          <div className="caption">
            <p className="eyebrow">Field notes · {event.date}</p>
            <h2>{records.note.title}</h2>
            <p className="report">{recap(records)}</p>
            <div className="channels">
              <Link className="scene-link" href="/field-notes/">
                Field notes <ArrowUpRight />
              </Link>
              <a className="scene-link" href={event.source}>
                {event.organizer} <ArrowUpRight />
              </a>
            </div>
          </div>
        </div>
      </>
    ),
    contact: (
      <>
        <img
          className="closing-fallback"
          src={records.media.closingImage}
          alt=""
          loading="lazy"
        />
        <div className="shot">
          <div className="caption">
            <p className="eyebrow">
              {records.general.name} · International CTF team
            </p>
            <h2>Contact</h2>
            <div className="channels">
              {[
                { label: 'CTFtime', url: records.general.source },
                ...records.contacts,
              ]
                .filter((link) => link.url)
                .map(({ label, url }) => (
                  <a className="scene-link" key={url} href={url}>
                    {label}
                    <ArrowUpRight />
                  </a>
                ))}
            </div>
          </div>
        </div>
        <footer className="colophon">
          <span>
            © {new Date().getFullYear()} {records.general.name}
          </span>
          <nav aria-label="Directory">
            {stops
              .filter((stop) => stop.href.endsWith('/') && stop.href !== '/')
              .map((stop) => (
                <Link key={stop.id} href={stop.href}>
                  {stop.label}
                </Link>
              ))}
          </nav>
        </footer>
      </>
    ),
  };
  for (const { id, label, text } of stops) {
    if (Object.hasOwn(sections, id)) continue;
    if (!text) throw Error('Missing section ' + id);
    sections[id] = (
      <div className="shot">
        <div className="caption">
          <h2>{label}</h2>
          <p className="report">{text}</p>
        </div>
      </div>
    );
  }
  return (
    <main className="home film" id="main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(team).replace(/</g, '\\u003c'),
        }}
      />
      <div className="trail" aria-hidden="true">
        {stops.map(({ id }) => (
          <span key={id} />
        ))}
      </div>
      {stops.map(({ id }) => (
        <section key={id} id={id} className="chapter">
          {sections[id]}
        </section>
      ))}
    </main>
  );
}
