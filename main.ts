import { animate } from 'animejs/animation';
import { filmProgress, loopPosition, readingIndex, stops } from './flag-track';

export function attachInterface() {
  const owner = new AbortController(),
    { signal } = owner;
  const film = document.querySelector<HTMLElement>('.film');
  const directory = document.querySelector<HTMLElement>('.roster');
  const panels = [...document.querySelectorAll<HTMLElement>('.film-stop')];
  const profiles = [...document.querySelectorAll<HTMLElement>('.profile')];
  const choices = [
    ...document.querySelectorAll<HTMLAnchorElement>('.roster-nav a'),
  ];
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  let current = -1,
    frame = 0,
    first = true;
  const activeNodes = film ? panels : profiles;
  function select(i: number) {
    if (i === current || !activeNodes[i]) return;
    current = i;
    activeNodes.forEach((el, j) => {
      el.inert = i !== j;
      el.toggleAttribute('data-active', i === j);
    });
    choices.forEach((a, j) => {
      if (j === i) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    if (film) {
      film.dataset.scene = stops[i].id;
      const advance = film.querySelector<HTMLAnchorElement>('.advance');
      if (advance) advance.href = '#' + stops[(i + 1) % stops.length].id;
      const copy = activeNodes[i].querySelector('.readout');
      if (copy && i !== 0 && !first && !motion.matches)
        animate(copy, {
          opacity: [0.16, 1],
          translateY: [5, 0],
          duration: 320,
          ease: 'outCubic',
        });
    }
    document.dispatchEvent(
      new CustomEvent('flag:reading', { detail: film ? i : 6 }),
    );
    first = false;
  }
  function lapLength() {
    if (film) return panels[0].offsetTop;
    return Math.max(
      1,
      (document.documentElement.scrollHeight - innerHeight) / 3,
    );
  }
  let previousLap = 0,
    previousPhase = 0;
  function follow() {
    frame = 0;
    if (!film && !directory) return;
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
    if (film) {
      const progress = filmProgress();
      const opening = Math.min(1, progress / 0.42);
      const returnToCrest = Math.max(0, (progress - 1.13) / 0.12);
      const mascotTravel = progress > 1.13 ? 1 - returnToCrest : opening;
      const mascotFade =
        progress > 1.13
          ? returnToCrest
          : 1 - Math.min(1, Math.max(0, (progress - 0.38) / 0.23));
      const clothReveal =
        progress > 1.13
          ? 1 - returnToCrest
          : Math.min(1, Math.max(0, (progress - 0.1) / 0.24));
      const reading = readingIndex(progress);
      film.style.setProperty(
        '--mascot-travel',
        String(motion.matches ? Number(reading === 1) : mascotTravel),
      );
      film.style.setProperty('--mascot-opacity', String(mascotFade));
      document.body.style.setProperty('--cloth-reveal', String(clothReveal));
      select(reading);
    } else {
      select(Math.round((position / lap) * profiles.length) % profiles.length);
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(follow);
  }
  function memberJump(i: number, instant: boolean) {
    window.scrollTo({
      top: lapLength() * (1 + i / profiles.length),
      behavior: instant || motion.matches ? 'instant' : 'smooth',
    });
  }
  function restore() {
    const hash = location.hash;
    if (film) {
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
    }
    if (directory) {
      const i = choices.findIndex((a) => a.hash === hash);
      if (i >= 0 || !hash) memberJump(Math.max(i, 0), true);
    }
    follow();
  }
  function navigateFilm(anchor: HTMLElement, hash: string) {
    const lap = lapLength();
    const y = lap + loopPosition(scrollY, lap);
    const destination =
      anchor.offsetTop + Math.round((y - anchor.offsetTop) / lap) * lap;
    if (Math.abs(y - scrollY) > 1) scrollTo({ top: y, behavior: 'instant' });
    if (location.hash !== hash) history.pushState(null, '', hash);
    scrollTo({
      top: destination,
      behavior: motion.matches ? 'instant' : 'smooth',
    });
  }
  film?.setAttribute('data-playing', '');
  directory?.setAttribute('data-book', '');
  film?.ownerDocument.addEventListener(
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
      navigateFilm(anchor, link.hash);
    },
    { signal },
  );
  choices.forEach((a, i) => {
    const go = (j: number) => {
      const next = choices[j];
      if (location.hash !== next.hash) history.pushState(null, '', next.hash);
      memberJump(j, true);
      follow();
      next.focus({ preventScroll: true });
    };
    a.addEventListener(
      'click',
      (e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          go(i);
        }
      },
      { signal },
    );
    a.addEventListener(
      'keydown',
      (e) => {
        if (
          !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
        )
          return;
        e.preventDefault();
        go(
          loopPosition(
            i + (['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1),
            profiles.length,
          ),
        );
      },
      { signal },
    );
  });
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
    if (film) document.body.style.removeProperty('--cloth-reveal');
  };
}
