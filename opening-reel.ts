import gsap from 'gsap';

export function playOpening(film: HTMLElement, motion: MediaQueryList) {
  const shutter = film.querySelector<HTMLElement>('.opening-shutter');
  const plate = film.querySelector<HTMLImageElement>('.ravine-stage img');
  const title = film.querySelector('.opening-wordmark');
  const light = shutter?.querySelector('.shutter-light');
  const lockup = shutter?.querySelector('.shutter-lockup');
  if (!shutter || !plate || !title || !light || !lockup || motion.matches ||
      !['', '#top', '#identity', '#main'].includes(location.hash)) return;
  try {
    if (sessionStorage.getItem('opening-seen')) return;
    sessionStorage.setItem('opening-seen', '1');
  } catch {
    // The scene can play when storage is restricted.
  }

  const controls = new AbortController();
  const options = { signal: controls.signal, passive: true };
  const started = performance.now();
  let flagReady = document.body.classList.contains('has-silk');
  let closing = false;
  let wait: number | undefined;
  let reveal: gsap.core.Timeline | undefined;
  shutter.hidden = false;
  film.dataset.opening = 'loading';

  const finish = () => {
    clearTimeout(wait);
    controls.abort();
    reveal?.kill();
    gsap.set([title, shutter, ...shutter.children], { clearProps: 'all' });
    shutter.hidden = true;
    delete film.dataset.opening;
  };
  const open = () => {
    if (closing) return;
    closing = true;
    film.dataset.opening = 'revealing';
    clearTimeout(wait);
    reveal = gsap.timeline({ onComplete: finish })
      .fromTo(light, { scaleX: .29, opacity: .30 }, {
        scaleX: 1.3, opacity: .59, duration: .30, ease: 'power3.out',
      })
      .to(lockup, { y: -6, opacity: 0, duration: .24, ease: 'power2.out' }, .08)
      .to(shutter, { opacity: 0, duration: .42, ease: 'power2.out' }, .12)
      .fromTo(title, { yPercent: 25, opacity: .25, clipPath: 'inset(0 0 44% 0)' }, {
        yPercent: 0, opacity: 1, clipPath: 'inset(0 0 0% 0)',
        duration: .73, ease: 'power4.out', clearProps: 'transform,opacity,clipPath',
      }, .13);
  };
  const ready = () => {
    if (!plate.complete || !flagReady || closing) return;
    clearTimeout(wait);
    wait = window.setTimeout(open, Math.max(0, 318 - (performance.now() - started)));
  };
  film.addEventListener('flag:ready', () => { flagReady = true; ready(); }, options);
  plate.addEventListener('load', ready, options);
  plate.addEventListener('error', ready, options);
  window.addEventListener('wheel', finish, options);
  window.addEventListener('touchstart', finish, options);
  window.addEventListener('pointerdown', finish, options);
  window.addEventListener('keydown', finish, options);
  motion.addEventListener('change', finish, options);
  wait = window.setTimeout(open, 850);
  ready();
  return finish;
}
