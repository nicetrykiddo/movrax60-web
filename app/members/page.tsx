import { Avatar } from '../avatar';
import { getSnapshot } from '../admin/storage';
import { publicMetadata } from '../public-content';
import { ArrowUpRight } from 'lucide-react';
import { prepareRoster } from './roster';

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
      <div className="profiles">
        {members.map((member) => (
          <article
            className="profile"
            id={member.id}
            aria-labelledby={member.id + '-title'}
            key={member.id}
          >
            <Avatar id={member.id} image={member.image} />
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
                <p className="profile-bio">{member.specialities.join(' · ')}</p>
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
              <div className="profile-links">
                {member.links.map(([label, url]) => (
                  <a className="source-link" key={label} href={url}>
                    {label}
                    <ArrowUpRight aria-hidden="true" size={16} />
                  </a>
                ))}
                {member.profile && (
                  <a className="source-link" href={member.profile}>
                    CTFtime <ArrowUpRight aria-hidden="true" size={16} />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
