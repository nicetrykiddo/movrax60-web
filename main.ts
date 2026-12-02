import gsap from 'gsap';
import Lenis from 'lenis';
import { playOpening } from './opening-reel';
import { filmProgress, filmTravel, readingIndex, stops } from './flag-track';

export function attachInterface() {
  const stage = document.querySelector<HTMLElement>('.film');
  if (!stage) return;
  const film = stage;
  const owner = new AbortController();
  const { signal } = owner;
  const panels = [...film.querySelectorAll<HTMLElement>('.film-stop')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const plates = film.querySelectorAll('.ravine-stage img');
  const dust = film.querySelector('.studio-dust');
  let track: gsap.core.Timeline | undefined;
  let lenis: Lenis | undefined;
  let current = -1, frame = 0, progress = 0, renderedProgress = -1, magnet: number | undefined;
  let gesture = 0, gestureFrom = 0, touchStart = 0, settling = false;

  function select(index: number) {
    if (index === current) return;
    current = index;
    panels.forEach((el, i) => {
      el.inert = i !== index;
      el.toggleAttribute('data-active', i === index);
    });
    film.dataset.scene = stops[index].id;
  }

  function stopMagnet(interrupt = false) {
    clearTimeout(magnet);
    gesture = 0;
    if (settling && interrupt) lenis?.scrollTo(scrollY, { immediate: true });
    settling = false;
  }

  function setScroll(top: number, instant = true) {
    stopMagnet();
    if (lenis) lenis.scrollTo(top, { immediate: instant, force: true });
    else scrollTo({ top, behavior: 'instant' });
  }

  function scheduleMagnet() {
    if (!lenis || settling || !gesture) return;
    clearTimeout(magnet);
    magnet = window.setTimeout(() => {
      if (!lenis || !gesture || document.querySelector('[role="dialog"]')) return;
      const end = filmTravel(film);
      const p = filmProgress(film);
      const direction = gesture;
      gesture = 0;
      // Decide by where the gesture began, including a touch flick with momentum.
      if (gestureFrom > end + 4 || (direction > 0 && gestureFrom >= end - 4)) return;
      const next = direction > 0 ? p > .115 : p > .88;
      const destination = next ? end : 0;
      if (Math.abs(destination - scrollY) < 3) return;
      settling = true;
      lenis.scrollTo(destination, {
        duration: .86,
        easing: gsap.parseEase('power3.inOut'),
        onComplete: () => { settling = false; },
      });
    }, 132);
  }

  function configureScroll() {
    stopMagnet();
    lenis?.destroy();
    if (motion.matches) {
      lenis = undefined;
      track?.revert();
      track = undefined;
      film.style.removeProperty('--look-x');
      film.style.removeProperty('--look-y');
      return;
    }
    if (plates.length && dust) {
      track ??= gsap.timeline({ paused: true })
        .fromTo(plates, { scale: 1.04, xPercent: 0 }, { scale: 1.16, xPercent: -2, duration: .55, ease: 'sine.inOut' }, 0)
        .to(plates, { scale: 1.06, xPercent: .5, duration: .45, ease: 'sine.inOut' }, .55)
        .fromTo(dust, { xPercent: 0, yPercent: 0 }, { xPercent: 7, yPercent: -3, duration: 1, ease: 'sine.inOut' }, 0);
    }
    lenis = new Lenis({
      autoRaf: true,
      lerp: .105,
      syncTouch: false,
      prevent: node => node.classList.contains('menu'),
    });
  }

  function follow(animated = true) {
    frame = 0;
    const next = filmProgress(film);
    progress = next;
    if (renderedProgress === progress && animated) return;
    renderedProgress = progress;
    track?.progress(progress);
    const reading = readingIndex(progress);
    const quiet = motion.matches;
    const trackBetween = (start: number, end: number) => {
      const t = gsap.utils.clamp(0, 1, (progress - start) / (end - start));
      return t * t * (3 - 2 * t);
    };
    // The sticky stage moves on the same scroll clock as the camera.
    const title = quiet ? 1 - reading : 1 - trackBetween(.44, .57);
    const result = quiet ? reading : trackBetween(.54, .79);
    film.style.setProperty('--title-pass', String(quiet ? 0 : trackBetween(.17, .66)));
    film.style.setProperty('--title-opacity', String(title));
    film.style.setProperty('--result-reveal', String(result));
    film.style.setProperty('--stage-cut', String(quiet ? reading : trackBetween(.36, .89)));
    film.style.setProperty('--hem-shade', String(trackBetween(.43, .76)));
    panels[0].toggleAttribute('data-crossing', reading === 1 && title > 0);
    panels[1].toggleAttribute('data-crossing', reading === 0 && result > 0);
    select(reading);
    if (animated) scheduleMagnet();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(() => follow());
  }

  function restore() {
    const id = location.hash.slice(1);
    if (id === 'team') {
      location.replace('/members/');
      return;
    }
    const legacy = new Map([
      ['results', ''], ['cyber-apocalypse', ''], ['nullcon', 'Nullcon'],
      ['ritsec', 'RITSEC'], ['script', 'scriptCTF'], ['chronos', 'CSCTF'],
    ]);
    if (legacy.has(id)) {
      const query = legacy.get(id);
      location.replace(query ? '/results/?q=' + encodeURIComponent(query) + '#all-results' : '/results/');
      return;
    }
    const destination = id === 'featured' ? panels[1] : id === 'contact' ? document.getElementById(id) : null;
    if (id === 'featured') setScroll(filmTravel(film));
    else if (destination) setScroll(destination.getBoundingClientRect().top + scrollY);
    else if (id === 'identity' || id === 'top') setScroll(0);
    follow(false);
    // A native fragment jump can happen before the scene attaches its click handler.
    destination?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }

  function navigate(anchor: HTMLElement, hash: string, focus: boolean) {
    if (location.hash !== hash) history.pushState(history.state, '', hash);
    const top = anchor === panels[0] ? 0 : anchor === panels[1]
      ? filmTravel(film)
      : anchor.getBoundingClientRect().top + scrollY;
    setScroll(top, focus || motion.matches);
    if (focus) {
      follow(false);
      anchor.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
    }
  }

  film.setAttribute('data-playing', '');
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (!link || event.defaultPrevented || event.button || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey ||
        link.origin !== location.origin || link.pathname !== location.pathname) return;
    const anchor = link.hash === '#top' ? panels[0] : [...panels, document.getElementById('contact')].find(el => el && '#' + el.id === link.hash);
    if (!anchor) return;
    event.preventDefault();
    navigate(anchor, link.hash, event.detail === 0);
  }, { signal });

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || !['ArrowLeft', 'ArrowRight'].includes(event.key) ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !(event.target instanceof HTMLElement) ||
        event.target.closest('a, button, input, select, textarea, [contenteditable], [role="dialog"]')) return;
    if (scrollY > filmTravel(film) + 3) return;
    const next = panels[current + (event.key === 'ArrowLeft' ? -1 : 1)];
    if (!next) return;
    event.preventDefault();
    navigate(next, '#' + next.id, true);
  }, { signal });

  addEventListener('wheel', (event) => {
    if (!lenis || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
        document.querySelector('[role="dialog"]')) return;
    if (settling) stopMagnet(true);
    const direction = Math.sign(event.deltaY);
    if (gesture !== direction) gestureFrom = scrollY;
    gesture = direction;
    scheduleMagnet();
  }, { signal, passive: true, capture: true });
  addEventListener('touchstart', event => {
    stopMagnet(true);
    gestureFrom = scrollY;
    touchStart = event.touches.length === 1 ? event.touches[0].clientY : 0;
  }, { signal, passive: true });
  addEventListener('touchend', event => {
    if (!touchStart || event.touches.length || !event.changedTouches.length) return;
    const travel = touchStart - event.changedTouches[0].clientY;
    if (Math.abs(travel) > 28) {
      gesture = Math.sign(travel);
      scheduleMagnet();
    }
    touchStart = 0;
  }, { signal, passive: true });
  addEventListener('touchcancel', () => { touchStart = 0; }, { signal });
  addEventListener('pointermove', event => {
    if (motion.matches || scrollY > filmTravel(film) || event.pointerType !== 'mouse') return;
    film.style.setProperty('--look-x', String(event.clientX / innerWidth - .5));
    film.style.setProperty('--look-y', String(event.clientY / innerHeight - .5));
  }, { signal, passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    film.style.removeProperty('--look-x');
    film.style.removeProperty('--look-y');
  }, { signal });
  addEventListener('hashchange', restore, { signal });
  addEventListener('popstate', restore, { signal });
  addEventListener('scroll', schedule, { signal, passive: true });
  addEventListener('resize', schedule, { signal });
  motion.addEventListener('change', () => { configureScroll(); follow(false); }, { signal });

  configureScroll();
  restore();
  const stopOpening = playOpening(film, motion);
  document.dispatchEvent(new Event('flag:route'));
  return () => {
    stopMagnet();
    stopOpening?.();
    track?.revert();
    owner.abort();
    lenis?.destroy();
    cancelAnimationFrame(frame);
  };
}
