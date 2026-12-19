'use client';
import type { Content } from './admin/model';
import { useEffect, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { ArrowUpRight, Equal, Volume2, VolumeX, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { chapter, position, stops } from '../flag-track';
import { BrandLink, BrandMark } from './brand';
const links = [
  ['Home', '/#top'],
  ['Members', '/members/'],
  ['Results', '/results/'],
  ['Field notes', '/field-notes/'],
  ['Contact', '/#contact'],
];
export function Header({
  name,
  media,
}: {
  name: string;
  media: Content['media'];
}) {
  const path = usePathname();
  const members = path === '/members' || path === '/members/';
  const [active, setActive] = useState(members ? 'Members' : 'Home');
  const [live, setLive] = useState(false);
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (path === '/') {
      const track = () => {
        setLive(document.body.classList.contains('has-silk'));
        setActive(stops[chapter(position())].label);
      };
      const observer = new MutationObserver(track);
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
      });
      track();
      window.addEventListener('scroll', track, { passive: true });
      return () => {
        observer.disconnect();
        window.removeEventListener('scroll', track);
      };
    }
    setActive(
      links.find(
        ([, href]) => href.replace(/\/$/, '') === path.replace(/\/$/, ''),
      )?.[0] ?? '',
    );
  }, [path]);
  const trackName =
    active === 'Members'
      ? media.membersAudio
      : active === 'Results'
        ? media.resultsAudio
        : media.homeAudio;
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
    const dest = path === '/' && live && !open ? '/#' + stops[index].id : href;
    const props = {
      href: dest,
      'aria-current': active === label ? ('location' as const) : undefined,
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
  if (
    !['/', '/results', '/members', '/field-notes'].includes(
      path.replace(/\/$/, '') || '/',
    )
  )
    return null;
  return (
    <header className="bar">
      <BrandLink name={name} />
      <nav className="pill-nav" aria-label="Main navigation">
        {menuLinks}
      </nav>
      <div className="bar-actions">
        <button
          className="sound"
          aria-pressed={on}
          aria-label={on ? 'Sound on' : 'Sound off'}
          onClick={() => setOn((value) => !value)}
        >
          {on ? <Volume2 /> : <VolumeX />}
          <span>Sound {on ? 'on' : 'off'}</span>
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
