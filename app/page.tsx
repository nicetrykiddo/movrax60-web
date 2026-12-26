import { Avatar } from './avatar';
import { ArrowRight, ArrowUpRight, Mail } from 'lucide-react';
import { prepareRoster } from './members/roster';
import { highlights } from './results';
import { getSnapshot } from './admin/storage';
import { publicMetadata } from './public-content';
import { siteOrigin } from './site-metadata';

export const generateMetadata = () => publicMetadata('/');

const homeUrl = siteOrigin + '/';
export default async function HomePage() {
  const { content: records } = await getSnapshot();
  const players = prepareRoster(records.members);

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

  const contacts = records.contacts.filter((link) => link.url);
  return (
    <main className="home" id="main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(team).replace(/</g, '\\u003c'),
        }}
      />
      <section className="intro" id="identity">
        <div>
          <h1>{records.general.name}</h1>
          <p>International CTF team</p>
        </div>
        <img
          className="mascot"
          src="/scenes/team-logo.webp"
          width={256}
          height={256}
          draggable={false}
          alt=""
        />
      </section>
      <div className="directory">
        <section id="featured">
          <div className="heading">
            <h2>Top results</h2>
            <a href="/results/">
              All results <ArrowRight size={15} />
            </a>
          </div>
          <ol id="standings">
            {highlights(records).map((event) => {
              const row = (
                <>
                  <span className="rank">#{event.place}</span>
                  <span>
                    {event.title}
                    {event.source && <ArrowUpRight size={14} />}
                  </span>
                  <span className="points">
                    {event.points != null
                      ? event.points.toLocaleString('en-GB') + ' pts'
                      : ''}
                  </span>
                </>
              );
              return (
                <li key={event.source || event.title}>
                  {event.source ? (
                    <a href={event.source}>{row}</a>
                  ) : (
                    <div>{row}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
        <section id="members">
          <div className="heading">
            <h2>Members</h2>
            <a href="/members/">
              All members <ArrowRight size={15} />
            </a>
          </div>
          <ul>
            {players.map((player) => (
              <li key={player.id}>
                <a href={'/members/#' + encodeURIComponent(player.id)}>
                  <Avatar id={player.id} image={player.image} />
                  {player.label}
                  {player.handle === records.general.captain && (
                    <small>Captain</small>
                  )}
                  <ArrowUpRight size={15} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <footer id="contact">
        <h2>Contact</h2>
        {contacts.map(({ label, url }) => (
          <a href={url} key={label}>
            {url.startsWith('mailto:') ? (
              <>
                <Mail size={16} />
                {url.slice(7)}
              </>
            ) : (
              <>
                {label}
                <ArrowUpRight size={15} />
              </>
            )}
          </a>
        ))}
        <a className="external" href={records.general.source}>
          CTFtime <ArrowUpRight size={15} />
        </a>
      </footer>
    </main>
  );
}
