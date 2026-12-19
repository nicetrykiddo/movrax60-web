import { getSnapshot } from './admin/storage';
import { publicMetadata } from './public-content';
import { ArrowUp, ArrowUpRight, ArrowDown, Box } from 'lucide-react';
import Link from 'next/link';
import { Masthead } from './masthead';
import { prepareRoster } from './members/roster';
import { stops } from '../flag-track';
import './opening.css';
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

  return (
    <main className="home film" id="main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(team).replace(/</g, '\\u003c'),
        }}
      />
      <section id="identity" className="chapter">
        <div className="intro">
          <h1>
            {records.general.name === 'movrax60' ? (
              <Masthead />
            ) : (
              records.general.name
            )}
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
              <span>Inspect crest</span>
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
          <a className="explore" href="#members">
            Scroll to explore <ArrowDown size={16} />
          </a>
        </div>
      </section>
      <section id="members" className="chapter">
        <div className="shot">
          <div className="caption">
            <p className="eyebrow">Team roster · {players.length} players</p>
            <h2>Members</h2>
            <div className="handles">
              {players.map((player, i) => (
                <Link
                  href={'/members/#' + encodeURIComponent(player.id)}
                  data-seal={i}
                  key={player.id}
                >
                  {player.label}
                </Link>
              ))}
            </div>
            <Link className="scene-link" href="/members/">
              Full roster <ArrowUpRight />
            </Link>
          </div>
        </div>
      </section>
      <section id="featured" className="chapter">
        <div className="shot">
          <div className="caption">
            <p className="eyebrow">CTF Results · {event.organizer}</p>
            <h2>{event.title}</h2>
            <p className="score">
              #{event.place} overall <span>·</span> {event.solved}/
              {event.challenges} solved
            </p>
            <Link className="scene-link" href="/results/">
              View results <ArrowUpRight />
            </Link>
          </div>
        </div>
      </section>
      <section id="notes" className="chapter">
        <div className="shot">
          <div className="caption">
            <p className="eyebrow">Field notes · {event.date}</p>
            <h2>{records.note.title}</h2>
            <p className="score">By {event.reportAuthor}</p>
            <Link className="scene-link" href="/field-notes/">
              Read field notes <ArrowUpRight />
            </Link>
          </div>
        </div>
      </section>
      <section id="contact" className="chapter">
        <img
          className="closing-fallback"
          src={records.media.closingImage}
          alt=""
          loading="lazy"
        />
        <div className="shot">
          <div className="caption">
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
            <a href="#top" className="back">
              Back to top <ArrowUp size={16} />
            </a>
          </div>
        </div>
      </section>
      <nav className="trail" aria-label="Chapters">
        {stops.map(({ id, label }) => (
          <a key={id} href={'#' + id} aria-label={label}>
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </main>
  );
}
