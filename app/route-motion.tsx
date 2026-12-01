'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export function RouteMotion() {
  const path = usePathname();
  useEffect(() => {
    const stage = document.querySelector<HTMLElement>('.result-room, .roster, .journal');
    if (!stage) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({
        autoRaf: true,
        syncTouch: false,
        prevent: node => node.classList.contains('menu'),
      });
      lenis.on('scroll', ScrollTrigger.update);

      if (stage.classList.contains('result-room')) {
        const projector = stage.querySelector('.projector');
        const screening = stage.querySelector('.screening');
        const exposure = stage.querySelector('.projection-exposure');
        const reel = gsap.timeline({
          scrollTrigger: { trigger: screening, start: 'top top', end: 'bottom bottom', scrub: true },
        });
        reel.to(projector, { scale: 1.1, xPercent: -2, duration: 1, ease: 'none' }, 0);
        for (const cut of [.41, .91]) {
          reel.to(exposure, { opacity: .24, duration: .03, ease: 'power1.in' }, cut)
            .to(exposure, { opacity: 0, duration: .06, ease: 'power2.out' }, cut + .03);
        }
        stage.querySelectorAll('.screening-shot').forEach((shot, i) => {
          const copy = shot.querySelector('.projection-copy');
          const letterbox = gsap.timeline({
            scrollTrigger: { trigger: shot, start: i === 0 ? 'top top' : 'top bottom', end: 'bottom top', scrub: .18 },
          });
          if (i > 0) letterbox.fromTo(copy, { opacity: .32, y: 30 }, { opacity: 1, y: 0, duration: .30 }, 0);
          letterbox.to(copy, { opacity: .42, y: -30, duration: .32 }, .68);
        });
      } else if (stage.classList.contains('roster')) {
        gsap.from(stage.querySelector('.roster-heading'), {
          y: 11, opacity: .7, duration: .62, ease: 'power3.out',
        });
        stage.querySelectorAll('.member-slide').forEach((slide, i) => {
          const picture = slide.querySelector('.slide-image');
          gsap.from(picture, {
            clipPath: 'inset(9% 5% 7% 5%)',
            scale: .97,
            opacity: .65,
            delay: (i % 4) * .04,
            duration: .40,
            ease: 'power3.out',
            clearProps: 'clipPath,transform,opacity',
            scrollTrigger: { trigger: slide, start: 'top 91%', once: true },
          });
        });
      } else {
        const cover = stage.querySelector('.salt-cover');
        gsap.from(stage.querySelector('.salt-plate'), {
          scale: 1.14,
          yPercent: -5,
          ease: 'none',
          scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: true },
        });
        gsap.from(stage.querySelector('.salt-cover h1'), {
          clipPath: 'inset(0 0 22% 0)', translateY: 17, opacity: .72,
          duration: .72, ease: 'power3.out', clearProps: 'clipPath,transform,opacity',
        });
        gsap.to(stage.querySelector('.edition-caption'), {
          y: -16, opacity: .45, ease: 'none',
          scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: true },
        });
      }
      return () => lenis.destroy();
    });
    return () => media.revert();
  }, [path]);
  return null;
}
