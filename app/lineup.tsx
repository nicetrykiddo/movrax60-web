'use client';
import { Dialog } from '@base-ui/react/dialog';
import { ArrowUpRight, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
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
  const [selected, setSelected] = useState<Player>();
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <div className="handles">
        {players.map((player, i) => (
          <Link
            key={player.id}
            className="player"
            aria-haspopup="dialog"
            href={'/members/#' + encodeURIComponent(player.id)}
            onClick={(event) => {
              if (
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                event.shiftKey
              )
                return;
              event.preventDefault();
              setSelected(player);
              setOpen(true);
            }}
          >
            <small>{String(i + 1).padStart(2, '0')}</small>
            <span>{player.label}</span>
            <ArrowUpRight size={19} />
          </Link>
        ))}
      </div>
      <Dialog.Portal>
        <Dialog.Backdrop className="player-shade" />
        <Dialog.Popup className="player-panel" data-native="">
          <Dialog.Close className="round" aria-label="Close profile">
            <X />
          </Dialog.Close>
          {selected && (
            <>
              <img src={selected.image} alt="" />
              <div className="player-copy">
                <p className="eyebrow">
                  {selected.handle && selected.handle === captain
                    ? 'Captain'
                    : 'Member'}{' '}
                  {selected.since && ' · ' + selected.since}
                </p>
                <Dialog.Title>{selected.label}</Dialog.Title>
                {selected.specialities.length > 0 && (
                  <p>{selected.specialities.join(' · ')}</p>
                )}
                {selected.bio && (
                  <Dialog.Description>{selected.bio}</Dialog.Description>
                )}
                {!!selected.otherTeams?.length && (
                  <p>Other teams · {selected.otherTeams.join(', ')}</p>
                )}
                {selected.htb && <History data={selected.htb} />}
                <div className="channels">
                  {selected.links.map(([label, url]) => (
                    <a className="scene-link" key={label} href={url}>
                      {label}
                      <ArrowUpRight />
                    </a>
                  ))}
                  {selected.profile && (
                    <a className="scene-link" href={selected.profile}>
                      CTFtime
                      <ArrowUpRight />
                    </a>
                  )}
                  <Link
                    className="scene-link"
                    href={'/members/#' + encodeURIComponent(selected.id)}
                    onClick={() => setOpen(false)}
                  >
                    Profile
                    <ArrowUpRight />
                  </Link>
                </div>
              </div>
            </>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
