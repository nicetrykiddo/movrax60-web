'use client';
import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export function ProjectionMotion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({
        autoRaf: true,
        smoothWheel: true,
        anchors: false,
      });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.to('.projector', {
        scale: 1.1,
        xPercent: -2,
        ease: 'none',
        scrollTrigger: {
          trigger: '.screening',
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
        },
      });
      for (const el of document.querySelectorAll(
        '.screening-shot:not(:first-of-type) .projection-copy',
      )) {
        gsap.from(el, {
          opacity: 0.22,
          y: 28,
          scrollTrigger: {
            trigger: el,
            start: 'top 95%',
            end: 'top 60%',
            scrub: true,
          },
        });
      }
      return () => lenis.destroy();
    });
    return () => media.revert();
  }, []);
  return null;
}
