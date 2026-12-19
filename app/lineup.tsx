import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { History } from './members/history';
import type { prepareRoster } from './members/roster';

type Player = ReturnType<typeof prepareRoster>[number];

export function Lineup({
  players,
  captain,
}: {
  players: Player[];
  captain: string;
}) {
  return (
    <div className="handles">
      {players.map((player, i) => (
        <article key={player.id} className="player-row">
          <Link
            className="player"
            href={'/members/#' + encodeURIComponent(player.id)}
          >
            <small>{String(i + 1).padStart(2, '0')}</small>
            <span>{player.label}</span>
            <ArrowUpRight size={17} />
          </Link>
          {player.handle === captain && captain && (
            <p className="eyebrow">Captain</p>
          )}
          {player.specialities.length > 0 && (
            <p>{player.specialities.join(' · ')}</p>
          )}
          {player.bio && <p>{player.bio}</p>}
          {player.htb && <History data={player.htb} />}
          {player.links.length > 0 && (
            <div className="channels">
              {player.links.map(([label, url]) => (
                <a href={url} key={label}>
                  {label} ↗
                </a>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
