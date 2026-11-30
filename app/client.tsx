'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { attachInterface } from '../main';

export function SceneClient() {
  const pathname = usePathname();

  useEffect(() => attachInterface(), [pathname]);

  useEffect(() => {
    if (pathname !== '/') return;

    const film = document.querySelector<HTMLElement>('.film');
    const intro = film?.querySelector<HTMLElement>('.home-intro');
    const skip = intro?.querySelector<HTMLButtonElement>('.intro-skip');
    if (!film || !intro || !skip) return;

    const controller = new AbortController();
    const { signal } = controller;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let close: (() => void) | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function finish() {
      clearTimeout(timeout);
      if (!film?.hasAttribute('data-intro') || !intro) return;
      film.removeAttribute('data-intro');
      intro.hidden = true;
      if (document.activeElement === skip) {
        film
          .querySelector<HTMLAnchorElement>('#identity a')
          ?.focus({ preventScroll: true });
      }
    }

    if (
      !reducedMotion.matches &&
      ['', '#top', '#identity'].includes(location.hash)
    ) {
      film.dataset.intro = '';
      intro.hidden = false;
      timeout = setTimeout(finish, 3200);
      skip.addEventListener('click', finish, { signal });
      document.addEventListener('flag:reading', finish, { once: true, signal });
      addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') finish();
        },
        { signal },
      );
      reducedMotion.addEventListener('change', finish, { signal });
    }

    import('../textile')
      .then(({ mountTextile }) => {
        if (!signal.aborted) close = mountTextile(finish);
      })
      .catch(finish);

    return () => {
      controller.abort();
      finish();
      close?.();
    };
  }, [pathname]);

  return null;
}
