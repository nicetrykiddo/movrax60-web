'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';

import { stops } from '../flag-track';
function focusHeading(target: Element) {
  const heading = target.querySelector<HTMLElement>('h1,h2');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

export function RouteMotion() {
  const path = usePathname().replace(/\/$/, '');
  useEffect(() => {
    if (path && !stops.some((stop) => stop.href === path + '/')) return;
    let initial = true;
    const cancel = () => {
      initial = false;
    };
    const inputs = new AbortController();
    for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      window.addEventListener(name, cancel, {
        signal: inputs.signal,
        passive: true,
      });
    if (location.hash && (!path || path === '/results')) {
      const element = document.getElementById(location.hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: 'instant' });
        focusHeading(element);
        const align = () => {
          if (
            !initial ||
            !element.isConnected ||
            location.hash !== '#' + element.id
          )
            return;
          if (lenis && element.classList.contains('chapter')) {
            lenis.resize();
            lenis.scrollTo(element, { immediate: true, force: true });
          } else element.scrollIntoView({ behavior: 'instant' });
        };
        document.fonts.ready.then(() =>
          requestAnimationFrame(() => requestAnimationFrame(align)),
        );
        document
          .querySelector('.film')
          ?.addEventListener('flag:ready', align, {
            once: true,
            signal: inputs.signal,
          });
      }
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let lenis: Lenis | undefined;
    function configure() {
      lenis?.destroy();
      if (motion.matches) {
        lenis = undefined;
        return;
      }
      lenis = new Lenis({
        autoRaf: true,
        lerp: 0.14,
        stopInertiaOnNavigate: true,
        prevent: (node) => node.matches('.menu,dialog,[data-native]'),
      });
    }
    function jump(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link?.hash) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      const top = target.getBoundingClientRect().top + scrollY;
      if (location.hash !== link.hash)
        history.pushState(history.state, '', link.hash);
      if (!lenis) {
        target.scrollIntoView({ behavior: 'instant' });
        focusHeading(target);
        return;
      }
      lenis.resize();
      lenis.scrollTo(top, {
        duration: Math.min(
          1.14,
          0.5 + (Math.abs(top - scrollY) / Math.max(1, innerHeight)) * 0.2,
        ),
        easing: (t) => t * t * (3 - 2 * t),
        onComplete: () => {
          if (target.isConnected) focusHeading(target);
        },
      });
    }
    configure();
    document.addEventListener('click', jump);
    motion.addEventListener('change', configure);
    return () => {
      initial = false;
      inputs.abort();
      document.removeEventListener('click', jump);
      motion.removeEventListener('change', configure);
      lenis?.destroy();
    };
  }, [path]);
  return null;
}
