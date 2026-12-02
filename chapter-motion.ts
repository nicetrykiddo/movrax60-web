import gsap from 'gsap';

export function makeChapterMotion(panels: HTMLElement[]) {
  const shots = panels.map(panel => {
    const copy = panel.querySelector<HTMLElement>('.readout');
    const heading = copy?.querySelector<HTMLElement>('.opening-wordmark, h2');
    const details = copy ? [...copy.children].filter(el => !el.matches('h1, h2')) : [];
    return { panel, heading, details, edit: undefined as gsap.core.Timeline | undefined };
  });

  function reset(shot: (typeof shots)[number]) {
    shot.edit?.kill();
    shot.panel.removeAttribute('data-outgoing');
    gsap.set([shot.heading, ...shot.details].filter(Boolean), { clearProps: 'transform,opacity,clipPath' });
  }

  return {
    cut(from: number, to: number, direction: number, animated: boolean) {
      const next = shots[to];
      const previous = shots[from];
      if (!next?.heading) return;
      const reversing = next.panel.hasAttribute('data-outgoing');
      for (const shot of shots) {
        if (!animated || (shot !== next && shot !== previous)) reset(shot);
      }
      if (!animated) return;
      next.edit?.kill();
      next.panel.removeAttribute('data-outgoing');
      if (!reversing) {
        gsap.set(next.heading, { opacity: 0, yPercent: 32 * direction, clipPath: 'inset(0 0 36% 0)' });
        if (next.details.length) gsap.set(next.details, { opacity: 0, y: 15 * direction });
      }

      if (previous?.heading) {
        previous.edit?.kill();
        previous.panel.setAttribute('data-outgoing', '');
        previous.edit = gsap.timeline({ onComplete: () => reset(previous) })
          .to(previous.heading, { opacity: 0, yPercent: -31 * direction, clipPath: 'inset(28% 0 0 0)', duration: .48, ease: 'power2.inOut' }, .06);
        if (previous.details.length) {
          previous.edit.to(previous.details, {
            opacity: 0, y: -14 * direction, duration: .29, stagger: .025, ease: 'power2.inOut',
          }, 0);
        }
      }
      next.edit = gsap.timeline({ onComplete: () => reset(next) })
        .to(next.heading, { opacity: 1, yPercent: 0, clipPath: 'inset(0% 0 0% 0)', duration: .72, ease: 'power3.out' }, .14);
      if (next.details.length) {
        next.edit.to(next.details, { opacity: 1, y: 0, duration: .42, stagger: .045, ease: 'power2.out' }, .30);
      }
    },
    reset() { shots.forEach(reset); },
  };
}
