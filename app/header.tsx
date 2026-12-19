'use client';
import type { Content } from './admin/model';
import { useEffect, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { ArrowUpRight, Equal, Volume2, VolumeX, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { chapter, position, stops } from '../flag-track';
import { publicPage } from './site-metadata';
import { BrandLink, BrandMark } from './brand';
import { Playback } from './playback';
import { usePress } from './press';
const links = stops.map(({ label, href }) => [label, href]);
export function Header({
  name,
  media,
}: {
  name: string;
  media: Content['media'];
}) {
  const path = usePathname();
  const [active, setActive] = useState(
    stops.find((stop) => stop.href === path),
  );

  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  usePress(on);
  useEffect(() => {
    if (path === '/') {
      const track = () => {
        setActive(stops[chapter(position())]);
      };
      window.addEventListener('resize', track);
      track();
      window.addEventListener('scroll', track, { passive: true });
      return () => {
        window.removeEventListener('resize', track);
        window.removeEventListener('scroll', track);
      };
    }
    setActive(stops.find((stop) => stop.href === path));
  }, [path]);
  const trackName = media[active?.sound ?? 'homeAudio'];
  useEffect(() => {
    if (!on) return;
    const audio = new Audio(trackName);
    let active = true;
    audio.loop = true;
    audio.volume = 0.32;
    function sync() {
      if (document.hidden) audio.pause();
      else
        audio.play().catch(() => {
          if (active && !document.hidden) setOn(false);
        });
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      active = false;
      audio.pause();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [on, trackName]);
  const menuLinks = links.map(([label, href], index) => {
    const dest = path === '/' ? '/#' + stops[index].id : href;
    const props = {
      href: dest,
      'aria-current':
        active?.id === stops[index].id ? ('location' as const) : undefined,
      onClick: () => setOpen(false),
    };
    const title = (
      <>
        {label}
        <ArrowUpRight size={18} />
      </>
    );
    return path === '/' && dest.startsWith('/#') ? (
      <a key={label} {...props} href={dest.slice(1)}>
        {title}
      </a>
    ) : (
      <Link key={label} {...props}>
        {title}
      </Link>
    );
  });
  if (!publicPage(path)) return null;
  return (
    <header className="bar">
      <BrandLink name={name} />
      <nav className="pill-nav" aria-label="Main navigation">
        {menuLinks}
      </nav>
      <div className="bar-actions">
        <Playback />
        <button
          className="sound"
          aria-pressed={on}
          aria-label={on ? 'Sound on' : 'Sound off'}
          onClick={() => setOn((value) => !value)}
        >
          {on ? <Volume2 /> : <VolumeX />}
        </button>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="mobile-trigger round" aria-label="Menu">
            <Equal />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="menu-backdrop" />
            <Dialog.Popup className="menu">
              <div className="menu-head">
                <Link className="brand" href="/" onClick={() => setOpen(false)}>
                  <BrandMark />
                  <span>{name}</span>
                </Link>
                <Dialog.Close className="round" aria-label="Close menu">
                  <X />
                </Dialog.Close>
              </div>
              <Dialog.Title>Menu</Dialog.Title>
              <nav aria-label="Mobile navigation">{menuLinks}</nav>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      <noscript>
        <nav className="plain-nav" aria-label="Page links">
          {links.map(([label, href]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
      </noscript>
    </header>
  );
}
