import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { playerId } from '../site';
import records from '../../records.json';
export const metadata: Metadata = {
  title: 'Members — movrax60',
  description: 'Meet the players on the movrax60 CTF team.',
};
export default function MembersPage() {
  return (
    <div className="directory">
      <main id="main" className="roster">
        <div className="member-sheet">
          <header className="scene-banner member-banner">
            <div className="window-scene scene-photo" aria-hidden="true" />
            <p className="eyebrow">Movrax60 roster</p>
            <h1>Members</h1>
          </header>
          <div className="roster-grid linen">
            <div className="roster-list">
              <p className="eyebrow">{String(records.members.length).padStart(2, '0')} players</p>
              <nav className="roster-nav" aria-label="Choose a member">
                {records.members.map((m, i) => (
                  <a key={m.handle} href={'#' + playerId(m.handle)}>
                    <small aria-hidden="true">{String(i + 1).padStart(2, '0')}</small>
                    {m.handle}
                    <ArrowRight aria-hidden="true" size={17} />
                  </a>
                ))}
              </nav>
            </div>
            <div className="profiles">
              <a className="source-link members-back" href="/members/">
                <ArrowLeft size={16} /> All members
              </a>
              {records.members.map((m) => (
                <article
                  className="profile"
                  id={playerId(m.handle)}
                  key={m.handle}
                >
                  <p className="eyebrow">
                    {m.handle === 'nicetrykiddo' ? 'Captain' : 'Player'}
                  </p>
                  <h2 tabIndex={-1}>{m.handle}</h2>
                  <div className="profile-details">
                    {m.focus && <p className="player-focus">{m.focus}</p>}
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
                      View CTFtime profile <ArrowUpRight size={16} />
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
