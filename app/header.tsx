'use client';
import type { Content } from './admin/model';
import { useEffect, useState, useRef } from 'react';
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
  const enabled = on && publicPage(path);
  const mixer = usePress(enabled);
  const tracks = useRef(
    new Map<string, { media: HTMLAudioElement; gain?: GainNode }>(),
  );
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
    const live = tracks.current;
    return () => {
      for (const track of live.values()) {
        track.media.pause();
        track.gain?.disconnect();
      }
      live.clear();
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const live = tracks.current;
    const audio = mixer.current;
    if (!live.has(trackName)) {
      const media = new Audio(trackName);
      media.loop = true;
      let gain: GainNode | undefined;
      if (
        audio &&
        new URL(trackName, location.href).origin === location.origin
      ) {
        gain = audio.createGain();
        gain.gain.value = 0;
        audio
          .createMediaElementSource(media)
          .connect(gain)
          .connect(audio.destination);
      } else media.volume = 0;
      live.set(trackName, { media, gain });
    }
    let active = true;
    const current = live.get(trackName)!;
    function sync() {
      if (document.hidden) {
        for (const track of live.values()) track.media.pause();
      } else
        void current.media.play().catch(() => {
          if (active && !document.hidden) setOn(false);
        });
    }
    sync();
    const volumes = new Map<HTMLAudioElement, number>();
    for (const track of live.values()) {
      if (track.gain && audio)
        track.gain.gain.setTargetAtTime(
          track === current ? 0.32 : 0,
          audio.currentTime,
          0.32,
        );
      else volumes.set(track.media, track.media.volume);
    }
    const start = performance.now();
    let frame = 0;
    function fade() {
      const t = Math.min(1, (performance.now() - start) / 1500);
      for (const [media, from] of volumes)
        media.volume = from + ((media === current.media ? 0.32 : 0) - from) * t;
      if (t < 1) frame = requestAnimationFrame(fade);
    }
    if (volumes.size) fade();
    const stop = window.setTimeout(() => {
      for (const track of live.values())
        if (track !== current) track.media.pause();
    }, 1600);
    document.addEventListener('visibilitychange', sync);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      clearTimeout(stop);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [enabled, trackName, mixer]);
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
