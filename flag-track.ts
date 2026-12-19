export const stops = [
  { id: 'identity', label: 'Home', href: '/', z: 11 },
  { id: 'members', label: 'Members', href: '/members/', z: -5 },
  { id: 'featured', label: 'Results', href: '/results/', z: -22 },
  { id: 'notes', label: 'Field notes', href: '/field-notes/', z: -38 },
  { id: 'contact', label: 'Contact', href: '/#contact', z: -58 },
] as const;

export function chapter(progress: number) {
  return Math.max(0, Math.min(stops.length - 1, Math.round(progress)));
}
export function position() {
  const main = document.querySelector('main');
  if (!main) return 0;
  const route = stops.findIndex((stop) => stop.href === location.pathname);
  if (route > 0) return route;
  const sections = main.querySelectorAll<HTMLElement>('.chapter');
  const offset = Math.max(0, -main.getBoundingClientRect().top);
  const max = main.offsetHeight - innerHeight;
  const index = (node: HTMLElement) =>
    stops.findIndex((stop) => stop.id === node.id);
  for (let i = 1; i < sections.length; i++) {
    const end = Math.min(max, sections[i].offsetTop);
    if (offset >= end) continue;
    const current = sections[i - 1];
    const start = current.offsetTop;
    const from = index(current);
    const hold = Math.max(0, current.offsetHeight - innerHeight);
    const traveled = offset - start;
    const drift = Math.min(0.38, (hold / innerHeight) * 0.24);
    const t =
      traveled < hold
        ? (drift * traveled) / hold
        : drift +
          ((1 - drift) * (traveled - hold)) / Math.max(1, end - start - hold);
    return from + (index(sections[i]) - from) * t;
  }
  return sections.length ? index(sections[sections.length - 1]) : 0;
}
