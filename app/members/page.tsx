import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import type { CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { prepareRoster } from './roster';
import { History } from './history';
import { ProfileInteractions } from './interactions';
import './members.css';

export const generateMetadata = () => publicMetadata('/members/');

export default async function MembersPage() {
  const { content: records } = await getSnapshot();
  const members = prepareRoster(records.members);
  return (
    <main id="main" className="roster">
      <header className="roster-heading">
        <h1>Members</h1>
        <p className="eyebrow">
          {members.length} {members.length === 1 ? 'player' : 'players'}
        </p>
      </header>
      <div className="light-table">
        <nav
          className="roster-nav"
          role="navigation"
          aria-label="Choose a member"
        >
          {members.map((member, index) => (
            <a
              className="member-slide"
              key={member.id}
              href={'#' + encodeURIComponent(member.id)}
              style={{ '--slide-order': index + 1 } as CSSProperties}
            >
              <span className="slide-window">
                <img
                  className="slide-image"
                  src={member.image}
                  alt=""
                  width={768}
                  height={576}
                  loading={index < 4 ? 'eager' : 'lazy'}
                />
              </span>
              <span className="slide-label">
                <span className="member-name">{member.label}</span>
                <ArrowRight aria-hidden="true" size={18} />
              </span>
            </a>
          ))}
        </nav>
        <div className="profiles">
          {members.map((member, index) => (
            <article
              className="profile"
              id={member.id}
              aria-labelledby={member.id + '-title'}
              key={member.id}
              style={
                {
                  '--after-row': Math.ceil((index + 1) / 4) * 4,
                  '--after-row-narrow': Math.ceil((index + 1) / 2) * 2,
                } as CSSProperties
              }
            >
              <img
                className="profile-image"
                src={member.image}
                alt=""
                width={768}
                height={576}
                loading="lazy"
              />
              <div className="profile-details">
                {member.handle && member.handle === records.general.captain && (
                  <p className="eyebrow">Captain</p>
                )}
                <h2 id={member.id + '-title'} tabIndex={-1}>
                  {member.label}
                </h2>
                {member.handle && member.handle !== member.label && (
                  <p className="profile-handle">{member.handle}</p>
                )}
                {member.specialities.length > 0 && (
                  <p className="profile-bio">
                    {member.specialities.join(' · ')}
                  </p>
                )}
                {member.bio && <p className="profile-bio">{member.bio}</p>}
                {(member.since || member.otherTeams?.length) && (
                  <dl>
                    {member.since && (
                      <div>
                        <dt>CTFtime since</dt>
                        <dd>{member.since}</dd>
                      </div>
                    )}
                    {!!member.otherTeams?.length && (
                      <div>
                        <dt>Other teams</dt>
                        <dd>{member.otherTeams.join(' · ')}</dd>
                      </div>
                    )}
                  </dl>
                )}
                {member.htb&&<History data={member.htb}/>}
                <div className="profile-links">
                  {member.links.map(([label, url]) => (
                    <a className="source-link" key={label} href={url}>
                      {label}
                      <ArrowUpRight aria-hidden="true" size={16} />
                    </a>
                  ))}
                  {member.profile && (
                    <a className="source-link" href={member.profile}>
                      CTFtime{' '}
                      <ArrowUpRight aria-hidden="true" size={16} />
                    </a>
                  )}
                  <a className="source-link members-back" href="/members/">
                    <ArrowLeft aria-hidden="true" size={16} /> All members
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      <ProfileInteractions />
    </main>
  );
}
