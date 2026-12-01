import { animate } from 'animejs/animation';
import { filmCycle, filmProgress, loopPosition, readingIndex, stops } from './flag-track';

export function attachInterface() {
  const stage = document.querySelector<HTMLElement>('.film');
  if (!stage) return;
  const film = stage;
  const owner = new AbortController(),
    { signal } = owner;
  const panels = [...film.querySelectorAll<HTMLElement>('.film-stop')];
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const counter = film.querySelector('.scene-counter');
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
    const chapter = i === 0 ? 1 : i === stops.length - 1 ? 3 : 2;
    film.style.setProperty('--chapter', String(chapter));
    if (counter) counter.textContent = '0' + chapter + ' / 03';
    const copy = panels[i].querySelector('.readout');
    if (copy && i !== 0 && !first && !motion.matches)
      animate(copy, {
        opacity: [0.16, 1],
        translateY: [5, 0],
        duration: 320,
        ease: 'outCubic',
      });
    document.dispatchEvent(new CustomEvent('flag:reading', { detail: i }));
    first = false;
  }
  const lapLength = () => panels[0].offsetTop;
  let previousLap = 0,
    previousPhase = 0;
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
    if (resized || scrollY < lap * 0.4 || scrollY > lap * 2.6)
      scrollTo({ top: lap + position, behavior: 'instant' });
    const progress = filmProgress();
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
    (anchor ?? panels[0]).scrollIntoView({ behavior: 'instant' });
    follow();
  }
  function navigateFilm(anchor: HTMLElement, hash: string, focus: boolean) {
    const lap = lapLength();
    const y = lap + loopPosition(scrollY, lap);
    const destination =
      anchor.offsetTop + Math.round((y - anchor.offsetTop) / lap) * lap;
    if (Math.abs(y - scrollY) > 1) scrollTo({ top: y, behavior: 'instant' });
    if (location.hash !== hash) history.pushState(history.state, '', hash);
    scrollTo({
      top: destination,
      behavior: focus || motion.matches ? 'instant' : 'smooth',
    });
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
  motion.addEventListener('change', schedule, { signal });
  restore();
  document.dispatchEvent(new Event('flag:route'));
  return () => {
    owner.abort();
    cancelAnimationFrame(frame);
    document.body.style.removeProperty('--hem-shade');
  };
}
