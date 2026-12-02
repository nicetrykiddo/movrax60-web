'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export function RouteMotion() {
  const path = usePathname();
  useEffect(() => {
    const stage = document.querySelector<HTMLElement>('.home, .result-room, .roster, .journal');
    if (!stage) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const proof = stage.querySelector('.proof-title');
      if (proof) {
        gsap.fromTo(proof, { '--proof-shift': '-.27em', '--proof-ink': .92, skewX: -6 }, {
          '--proof-shift': '0em', '--proof-ink': 0, skewX: 0,
          duration: .84, ease: 'power3.out',
          scrollTrigger: { trigger: proof, start: 'top 92%', toggleActions: 'play none none reset' },
        });
      }
      const salt = stage.querySelector('.salt-signature');
      if (salt) {
        const lead = salt.previousElementSibling;
        const credits = gsap.timeline({
          scrollTrigger: { trigger: salt.parentElement, start: 'top 92%', toggleActions: 'play none none reset' },
        });
        if (lead) credits.from(lead, { xPercent: -7, yPercent: 15, opacity: .4, duration: .60, ease: 'power3.out' }, 0);
        credits.fromTo(salt, {
          xPercent: 9, rotation: -3, clipPath: 'polygon(-16% -20%, -12% -20%, -28% 128%, -16% 128%)',
        }, {
          xPercent: 0, rotation: 0, clipPath: 'polygon(-16% -20%, 137% -20%, 117% 128%, -16% 128%)',
          duration: .92, ease: 'power3.inOut', clearProps: 'clipPath,transform',
        }, .08);
      }
      if (stage.classList.contains('home')) {
        stage.querySelectorAll('[data-home-reveal]').forEach(item => {
          gsap.fromTo(item, { y: 26, opacity: .62 }, {
            y: 0, opacity: 1, ease: 'none',
            scrollTrigger: { trigger: item, start: 'top 97%', end: 'top 70%', scrub: .3 },
          });
        });
        const contact = stage.querySelector('.home-contact');
        const water = contact?.querySelector('.contact-water');
        const crest = contact?.querySelector('.contact-crest img');
        if (water && crest) {
          const closing = gsap.timeline({
            scrollTrigger: { trigger: contact, start: 'top bottom', end: 'top 5%', scrub: .28 },
          });
          closing.fromTo(crest, { yPercent: -3, scale: 1.06 }, { yPercent: 0, scale: 1, ease: 'none' }, 0)
            .fromTo(water, { yPercent: 7, opacity: .28 }, { yPercent: 0, opacity: 0, ease: 'sine.inOut' }, 0);
        }
        const note = stage.querySelector('.home-notes');
        const image = note?.querySelector('img');
        if (image) gsap.fromTo(image, { scale: 1.11, yPercent: -3 }, {
          scale: 1.06, yPercent: 2, ease: 'none',
          scrollTrigger: { trigger: note, start: 'top bottom', end: 'bottom top', scrub: .4 },
        });
        return;
      }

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
        const shots = [...stage.querySelectorAll('.screening-shot')];
        for (let i = 1; i < shots.length; i++) {
          const cut = (i - .5) / (shots.length - 1);
          reel.to(exposure, { opacity: .24, duration: .03, ease: 'power1.in' }, cut)
            .to(exposure, { opacity: 0, duration: .06, ease: 'power2.out' }, cut + .03);
        }
        shots.forEach((shot, i) => {
          const copy = shot.querySelector('.projection-copy');
          const letterbox = gsap.timeline({
            scrollTrigger: { trigger: shot, start: i === 0 ? 'top top' : 'top bottom', end: 'bottom top', scrub: .18 },
          });
          const rank = shot.querySelector('.rank-print');
          gsap.fromTo(rank, { '--misregister': 1, yPercent: 12, skewY: -3 }, {
            '--misregister': 0, yPercent: 0, skewY: 0, duration: .57, ease: 'power3.out',
            scrollTrigger: { trigger: rank, start: 'top 93%', toggleActions: 'restart none restart none' },
          });
          letterbox.to(shot.querySelector('.projected-rank'), { skewY: -2, xPercent: -3, duration: .24, ease: 'power2.in' }, .76);
          if (i > 0) letterbox.fromTo(copy, { opacity: .32, y: 30 }, { opacity: 1, y: 0, duration: .30 }, 0);
          letterbox.to(copy, { opacity: .42, y: -30, duration: .32 }, .68);
        });
      } else if (stage.classList.contains('roster')) {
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
        gsap.to(stage.querySelector('.salt-cover h1'), {
          yPercent: -16, rotation: -2, transformOrigin: 'left bottom', ease: 'none',
          scrollTrigger: { trigger: cover, start: 'top top', end: 'bottom top', scrub: .24 },
        });
        stage.querySelectorAll('[data-note-reveal]').forEach(item => {
          gsap.from(item, {
            y: 22, opacity: .68, duration: .48, ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: item, start: 'top 88%', once: true },
          });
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
