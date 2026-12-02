'use client';
import { useEffect, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { ArrowUpRight, Equal, Volume2, VolumeX, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLink, BrandMark } from './brand';
const links = [
  ['Home', '/#top'],
  ['CTF Results', '/results/'],
  ['Members', '/members/'],
  ['Field Notes', '/field-notes/'],
  ['Contact', '/#contact'],
];
export function Header() {
  const path = usePathname();
  const [atContact, setAtContact] = useState(false);
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const active = path === '/'
    ? atContact ? 'Contact' : 'Home'
    : (links.find(([, href]) => href.replace(/\/$/, '') === path.replace(/\/$/, ''))?.[0] ?? '');

  useEffect(() => {
    if (path !== '/') return;
    const footer = document.getElementById('contact');
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setAtContact(entry.isIntersecting), {
      rootMargin: '-54% 0px -12% 0px',
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, [path]);
  const trackName = path.includes('/members')
    ? 'window'
    : path.includes('/results')
      ? 'projector'
      : 'ambient';
  useEffect(() => {
    if (!on) return;
    const audio = new Audio('/audio/' + trackName + '.mp3');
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
  const menuLinks = links.map(([label, href]) => {
    const dest = href;
    const props = {
      href: dest,
      'aria-current': active === label ? ('location' as const) : undefined,
      onClick: () => setOpen(false),
    };
    const title = (
      <>
        <span className="nav-legend"><span>{label}</span><i aria-hidden="true" data-ink={label} /></span>
        <ArrowUpRight aria-hidden="true" size={18} />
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
      <BrandLink />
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
                  <span>movrax60</span>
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
          {menuLinks}
        </nav>
      </noscript>
    </header>
  );
}
