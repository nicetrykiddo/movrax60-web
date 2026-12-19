import chapters from './chapters.json' with { type: 'json' };

export type Stop = {
  text?: string;
  id: string;
  label: string;
  href: string;
  z: number;
  sound: 'homeAudio' | 'membersAudio' | 'resultsAudio';
};

export function route(
  entries: ((typeof chapters)[number] & { text?: string })[],
): Stop[] {
  if (entries[0]?.id !== 'identity' || entries.length < 2)
    throw Error('Start with identity and include another chapter.');
  const ids = new Set<string>();
  return entries.map((entry, index) => {
    const { id, label, href, z, sound } = entry;
    if (
      !/^[a-z][a-z0-9-]*$/.test(id) ||
      ids.has(id) ||
      (entry.text !== undefined &&
        (typeof entry.text !== 'string' || !entry.text.trim())) ||
      (href.startsWith('/#') && href !== '/#' + id) ||
      !label.trim() ||
      !/^\/(?:[a-z0-9-]+\/|#[a-z0-9-]+)?$/.test(href) ||
      !Number.isFinite(z) ||
      (index > 0 && entries[index - 1].z <= z) ||
      (sound !== 'homeAudio' &&
        sound !== 'membersAudio' &&
        sound !== 'resultsAudio')
    )
      throw Error('Check chapter ' + id + ' and its position.');
    ids.add(id);
    return { ...entry, sound };
  });
}
export const stops = route(chapters);
export function destination(id: string) {
  const stop = stops.find((s) => s.id === id);
  return stop ? '#' + stop.id : undefined;
}
export function chapter(progress: number) {
  return Math.max(0, Math.min(stops.length - 1, Math.round(progress)));
}
export function position() {
  const main = document.querySelector('main');
  if (!main) return 0;
  const route = stops.findIndex((stop) => stop.href === location.pathname);
  if (location.pathname !== '/') return Math.max(1, route);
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
