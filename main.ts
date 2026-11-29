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
  const links = [
    ...document.querySelectorAll<HTMLAnchorElement>('.marks-nav a'),
  ];
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-step]'),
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
    const choicesHere = film ? links : choices,
      selected = film ? i - 1 : i;
    choicesHere.forEach((a, j) => {
      if (j === selected) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    if (film) {
      film.dataset.scene =
        i === 0
          ? 'identity'
          : i <= 5
            ? 'results'
            : i === 6
              ? 'team'
              : 'contact';
      buttons.forEach(
        (b) => (b.disabled = Number(b.dataset.step) < 0 ? i <= 1 : i >= 5),
      );
      const advance = film.querySelector<HTMLAnchorElement>('.advance');
      if (advance) advance.href = i === 6 ? '#contact' : '#results';
      const copy = activeNodes[i].querySelector('.readout');
      if (copy && !first && !motion.matches)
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
    if (film) select(readingIndex(filmProgress()));
    else
      select(Math.round((position / lap) * profiles.length) % profiles.length);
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
      const id = hash === '#cyber-apocalypse' ? 'results' : hash.slice(1);
      const anchor =
        !id || id === 'top' || id === 'main'
          ? panels[0]
          : document.getElementById(id);
      anchor?.scrollIntoView({ behavior: 'instant' });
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
  function moveEvent(delta: number) {
    const index = Math.min(5, Math.max(1, current + delta));
    navigateFilm(panels[index], '#' + stops[index].id);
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
  buttons.forEach((b) =>
    b.addEventListener('click', () => moveEvent(Number(b.dataset.step)), {
      signal,
    }),
  );
  document.addEventListener(
    'flag:step',
    (e) => moveEvent((e as CustomEvent<number>).detail),
    { signal },
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        film &&
        current >= 1 &&
        current <= 5 &&
        ['ArrowRight', 'ArrowLeft'].includes(e.key) &&
        !document.querySelector('[role=dialog]')
      ) {
        e.preventDefault();
        moveEvent(e.key === 'ArrowRight' ? 1 : -1);
      }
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
      if (directory) restore();
      else schedule();
    },
    { signal },
  );
  addEventListener('popstate', restore, { signal });
  addEventListener('scroll', schedule, { signal, passive: true });
  addEventListener('resize', schedule, { signal });
  restore();
  document.dispatchEvent(new Event('flag:route'));
  return () => {
    owner.abort();
    cancelAnimationFrame(frame);
  };
}
