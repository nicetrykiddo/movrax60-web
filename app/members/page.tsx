import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { playerId } from '../site';
import records from '../../records.json';
export const metadata: Metadata = {
  title: 'Members — movrax60',
  description: 'Meet the players on the movrax60 CTF team.',
};
export default function MembersPage() {
  return (
    <div className="directory">
      <div className="window-scene" aria-hidden="true">
        <i />
        <div className="condensation">
          {Array.from({ length: 14 }, (_, i) => (
            <b
              key={i}
              style={{
                left: ((i * 37 + 13) % 98) + '%',
                top: ((i * 23 + 11) % 80) + '%',
                animationDelay: -(i * 3.1) + 's',
                animationDuration: 12 + (i % 6) + 's',
              }}
            />
          ))}
        </div>
      </div>
      <main id="main" className="roster">
        <div className="member-sheet">
          <Link className="quiet-link to-film" href="/#team">
            <ArrowLeft /> Return to the flag
          </Link>
          <h1>Members</h1>
          <div className="roster-grid">
            <nav className="roster-nav" aria-label="Choose a member">
              {records.members.map((m, i) => (
                <a key={m.handle} href={'#' + playerId(m.handle)}>
                  <small aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </small>
                  {m.handle}
                </a>
              ))}
            </nav>
            <div className="profiles">
              {records.members.map((m, i) => (
                <article
                  className="profile"
                  id={playerId(m.handle)}
                  key={m.handle}
                >
                  <p className="eyebrow">
                    {m.handle === 'nicetrykiddo' ? 'Captain' : 'Player'} ·{' '}
                    {String(i + 1).padStart(2, '0')} / {String(records.members.length).padStart(2, '0')}
                  </p>
                  <h2>{m.handle}</h2>
                  <div className="profile-details">
                    {m.focus && <p>{m.focus}</p>}
                    <dl>
                      <div>
                        <dt>First listed</dt>
                        <dd>{m.since}</dd>
                      </div>
                      {m.otherTeams && (
                        <div>
                          <dt>Also listed with</dt>
                          <dd>{m.otherTeams.join(' · ')}</dd>
                        </div>
                      )}
                    </dl>
                    <a className="source-link" href={m.profile}>
                      CTFtime profile <ArrowUpRight size={16} />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
