'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Lenis from 'lenis';

const paths: Record<string, string> = {
  '/members': 'members',
  '/results': 'featured',
  '/field-notes': 'notes',
};

function focusHeading(target: Element) {
  const heading = target.querySelector<HTMLElement>('h1,h2');
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

export function RouteMotion() {
  const path = usePathname().replace(/\/$/, '');
  useEffect(() => {
    if (path && !paths[path]) return;
    if (!path && location.hash) {
      const element = document.getElementById(location.hash.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: 'instant' });
        focusHeading(element);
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
        duration: 1.24,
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
      document.removeEventListener('click', jump);
      motion.removeEventListener('change', configure);
      lenis?.destroy();
    };
  }, [path]);
  return paths[path] ? (
    <Link
      href={'/#' + paths[path]}
      className="resume"
      aria-label="Back to journey"
    >
      <ArrowLeft size={16} />
      <span>
        Back<span> to journey</span>
      </span>
    </Link>
  ) : null;
}
