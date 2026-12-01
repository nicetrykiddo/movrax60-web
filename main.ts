import gsap from 'gsap';
import { playOpening } from './opening-reel';
import Lenis from 'lenis';
import { filmCycle, filmProgress, loopPosition, readingIndex, stops } from './flag-track';

export function attachInterface() {
  const stage = document.querySelector<HTMLElement>('.film');
  if (!stage) return;
  const film = stage;
  const owner = new AbortController(),
    { signal } = owner;
  const panels = [...film.querySelectorAll<HTMLElement>('.film-stop')];
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const image = film.querySelector('.satin-plate img');
  const dust = film.querySelector('.studio-dust');
  let track: gsap.core.Timeline | undefined;
  let chapterCut: gsap.core.Tween | undefined;
  let scrollEngine: Lenis | undefined;
  let current = -1,
    frame = 0,
    first = true;
  function select(i: number) {
    if (i === current || !panels[i]) return;
    current = i;
    panels.forEach((el, j) => {
      el.inert = i !== j;
      el.toggleAttribute('data-active', i === j);
    });
    film.dataset.scene = stops[i].id;
    const copy = panels[i].querySelector('.readout');
    chapterCut?.progress(1).kill();
    if (copy && i !== 0 && !first && !motion.matches) {
      chapterCut = gsap.fromTo(copy,
        { opacity: .55, y: i === 3 ? 0 : 12 },
        { opacity: 1, y: 0, duration: .42, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }
    document.dispatchEvent(new CustomEvent('flag:reading', { detail: i }));
    first = false;
  }
  const lapLength = () => panels[0].offsetTop;
  let previousLap = 0,
    previousPhase = 0;
  function setScroll(top: number, instant = true) {
    if (scrollEngine) scrollEngine.scrollTo(top, { immediate: instant, force: true });
    else scrollTo({ top, behavior: instant ? 'instant' : 'smooth' });
  }
  function configureScroll() {
    scrollEngine?.destroy();
    if (motion.matches) {
      chapterCut?.progress(1).kill();
      track?.progress(0).kill();
      track = undefined;
    } else if (image && dust && !track) {
      track = gsap.timeline({ paused: true })
        .fromTo(image, { scale: 1, xPercent: 0 }, { scale: 1.19, xPercent: -2, duration: .62, ease: 'power1.inOut' }, 0)
        .to(image, { scale: 1, xPercent: 0, duration: .38, ease: 'power1.inOut' }, .62)
        .fromTo(dust, { xPercent: 0, yPercent: 0 }, { xPercent: 5, yPercent: -2, duration: .62, ease: 'sine.inOut' }, 0)
        .to(dust, { xPercent: 0, yPercent: 0, duration: .38, ease: 'sine.inOut' }, .62);
    }
    scrollEngine = motion.matches ? undefined : new Lenis({
      autoRaf: true,
      lerp: .13,
      syncTouch: false,
      prevent: node => node.classList.contains('menu'),
    });
  }
  function follow() {
    frame = 0;
    const lap = lapLength();
    if (!lap) return;
    const resized = previousLap > 0 && lap !== previousLap;
    const position = resized ? previousPhase * lap : loopPosition(scrollY, lap);
    previousLap = lap;
    previousPhase = position / lap;
    // Rebase well outside the middle lap so native wheel and touch scrolling
    // can carry momentum across the actual end of the camera path.
    if (resized || scrollY < lap * 0.4 || scrollY > lap * 2.6) {
      const top = lap + position;
      const remaining = !resized && scrollEngine?.isScrolling === 'smooth'
        ? scrollEngine.targetScroll - scrollEngine.animatedScroll
        : 0;
      setScroll(top);
      if (remaining) scrollEngine?.scrollTo(top + remaining, { lerp: .13, programmatic: false });
    }
    const progress = filmProgress();
    track?.progress(progress / filmCycle);
    const openingTravel = progress >= 1.21 ? 0 : Math.min(1, progress / .18);
    film.style.setProperty('--opening-travel', String(motion.matches ? 0 : openingTravel));
    const shade = Math.min(1, Math.max(0, (progress - 0.1) / 0.13));
    document.body.style.setProperty(
      '--hem-shade',
      String(progress > 1.08 ? (filmCycle - progress) / 0.17 : shade),
    );
    select(readingIndex(progress));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(follow);
  }
  function restore() {
    const hash = location.hash;
    const id = hash.slice(1);
    const legacyResults: Record<string, string> = {
      results: '',
      'cyber-apocalypse': '',
      nullcon: 'Nullcon',
      ritsec: 'RITSEC',
      script: 'scriptCTF',
      chronos: 'CSCTF',
    };
    if (Object.hasOwn(legacyResults, id)) {
      const query = legacyResults[id];
      location.replace(
        query
          ? '/results/?q=' + encodeURIComponent(query) + '#all-results'
          : '/results/',
      );
      return;
    }
    const anchor =
      !id || id === 'top' || id === 'main'
        ? panels[0]
        : document.getElementById(id);
    setScroll((anchor ?? panels[0]).offsetTop);
    follow();
  }
  function navigateFilm(anchor: HTMLElement, hash: string, focus: boolean) {
    const lap = lapLength();
    const y = lap + loopPosition(scrollY, lap);
    const destination =
      anchor.offsetTop + Math.round((y - anchor.offsetTop) / lap) * lap;
    if (Math.abs(y - scrollY) > 1) setScroll(y);
    if (location.hash !== hash) history.pushState(history.state, '', hash);
    setScroll(destination, focus || motion.matches);
    if (focus) {
      follow();
      anchor.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
    }
  }
  film.setAttribute('data-playing', '');
  film.ownerDocument.addEventListener(
    'click',
    (e) => {
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      if (
        !link ||
        e.defaultPrevented ||
        e.button ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      if (
        link.origin !== location.origin ||
        link.pathname !== location.pathname
      )
        return;
      const anchor =
        link.hash === '#top'
          ? panels[0]
          : panels.find((el) => '#' + el.id === link.hash);
      if (!anchor) return;
      e.preventDefault();
      navigateFilm(anchor, link.hash, e.detail === 0);
    },
    { signal },
  );
  film.ownerDocument.addEventListener('keydown', (e) => {
    if (
      e.defaultPrevented || !['ArrowLeft', 'ArrowRight'].includes(e.key) ||
      e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
      !(e.target instanceof HTMLElement) ||
      e.target.closest('a, button, input, select, textarea, [contenteditable], [role="dialog"]')
    ) return;
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    const next = panels[loopPosition(current + step, panels.length)];
    if (!next) return;
    e.preventDefault();
    navigateFilm(next, '#' + next.id, true);
  }, { signal });
  addEventListener(
    'hashchange',
    () => {
      restore();
    },
    { signal },
  );
  addEventListener('popstate', restore, { signal });
  addEventListener('scroll', schedule, { signal, passive: true });
  addEventListener('resize', schedule, { signal });
  motion.addEventListener('change', () => {
    configureScroll();
    schedule();
  }, { signal });
  restore();
  configureScroll();
  const stopOpening = playOpening(film, motion);
  document.dispatchEvent(new Event('flag:route'));
  return () => {
    stopOpening?.();
    chapterCut?.progress(1).kill();
    track?.progress(0).kill();
    owner.abort();
    scrollEngine?.destroy();
    cancelAnimationFrame(frame);
    document.body.style.removeProperty('--hem-shade');
  };
}
