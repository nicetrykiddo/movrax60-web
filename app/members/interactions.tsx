'use client';

import { useEffect } from 'react';

export function ProfileInteractions() {
  useEffect(() => {
    const roster = document.querySelector<HTMLElement>('.roster');
    if (!roster) return;
    const tiles = [...roster.querySelectorAll<HTMLAnchorElement>('.member-slide')];
    const profiles = [...roster.querySelectorAll<HTMLElement>('.profile')];
    const narrow = matchMedia('(max-width: 899px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const canFollow = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const owner = new AbortController();
    const { signal } = owner;

    let selected = -1;
    let transition: ViewTransition | undefined;
    let namedImage: HTMLElement | null = null;
    let namedLabel: HTMLElement | null = null;

    function namePortrait(container?: Element) {
      const image = container?.querySelector<HTMLElement>('img') ?? null;
      const label = container?.querySelector<HTMLElement>('.member-name') ?? null;
      namedImage?.style.removeProperty('view-transition-name');
      if (image) image.style.viewTransitionName = 'member-artwork';
      namedImage = image;
      namedLabel?.style.removeProperty('view-transition-name');
      if (label) label.style.viewTransitionName = 'member-lettering';
      namedLabel = label;
    }

    function stopTransition() {
      transition?.skipTransition();
      transition = undefined;
      namePortrait();
      roster?.removeAttribute('data-transitioning');
    }

    function show(index: number, interactive = false) {
      const previous = selected;
      stopTransition();
      function apply(reveal: boolean) {
        selected = index;
        tiles.forEach((tile, i) => {
          const active = i === selected;
          tile.setAttribute('aria-expanded', String(active));
          if (active) tile.setAttribute('aria-current', 'location');
          else tile.removeAttribute('aria-current');
          profiles[i].toggleAttribute('data-active', active);
          profiles[i].toggleAttribute('data-reveal', active && reveal && i !== previous);
        });
        if (index >= 0) {
          const profile = profiles[index];
          profile.scrollIntoView({ block: 'nearest', behavior: 'instant' });
          if (interactive) profile.querySelector('h2')?.focus({ preventScroll: true });
        } else if (interactive) tiles[previous]?.focus();
      }

      const origin = index >= 0 ? tiles[index] : profiles[previous];
      const destination = index >= 0 ? profiles[index] : tiles[previous];
      if (!interactive || reduced.matches || !document.startViewTransition ||
          index === previous || !origin || !destination) {
        apply(interactive && !reduced.matches);
        return;
      }

      roster?.setAttribute('data-transitioning', '');
      namePortrait(origin);
      const animation = document.startViewTransition(() => {
        if (animation !== transition) return;
        namePortrait(destination);
        apply(false);
      });
      transition = animation;
      const finish = () => {
        if (transition !== animation) return;
        transition = undefined;
        stopTransition();
      };
      void animation.finished.then(finish, finish);
    }

    function restore() {
      const target = tiles.findIndex((tile) => tile.hash === location.hash);
      if (target !== selected || transition) show(target);
    }

    function select(index: number) {
      const url = index < 0 ? location.pathname + location.search : tiles[index].hash;
      if (location.hash !== (index < 0 ? '' : url)) {
        history.pushState(history.state, '', url);
      }
      show(index, true);
    }

    tiles.forEach((tile, i) => {
      tile.setAttribute('aria-controls', profiles[i].id);
      tile.setAttribute('aria-expanded', 'false');
      const artwork = tile.querySelector<HTMLElement>('.slide-window')!;
      const resetLight = () => {
        artwork.style.removeProperty('--light-x');
        artwork.style.removeProperty('--light-y');
      };
      tile.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' || !canFollow.matches || transition) return;
        const rect = tile.getBoundingClientRect();
        const x = Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100));
        const y = Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100));
        artwork.style.setProperty('--light-x', `${x.toFixed(1)}%`);
        artwork.style.setProperty('--light-y', `${y.toFixed(1)}%`);
      }, { signal, passive: true });
      tile.addEventListener('pointerleave', resetLight, { signal });
      canFollow.addEventListener('change', resetLight, { signal });
      tile.addEventListener('keydown', (event) => {
        const columns = narrow.matches ? 2 : 4;
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
        if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const neighbor = tiles[i + step];
        if (!neighbor) return;
        event.preventDefault();
        neighbor.focus();
      }, { signal });
    });

    roster.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey ||
          event.metaKey || event.shiftKey || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLAnchorElement>('.member-slide, .members-back');
      if (!control) return;
      event.preventDefault();
      select(tiles.indexOf(control));
    }, { signal });
    roster.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && location.hash && (selected >= 0 || transition)) {
        event.preventDefault();
        select(-1);
      }
    }, { signal });
    reduced.addEventListener('change', () => {
      if (reduced.matches && transition) restore();
    }, { signal });
    addEventListener('hashchange', restore, { signal });
    addEventListener('popstate', restore, { signal });
    roster.setAttribute('data-light-table', '');
    restore();

    return () => {
      owner.abort();
      stopTransition();
    };
  }, []);

  return null;
}
