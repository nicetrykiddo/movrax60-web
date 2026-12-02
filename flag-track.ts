// The camera positions are the same cloth UVs and orbit angles used to draw
// the editable OpenPencil study. Distances are in the Blender rig's units.
export const stops = [
  { id: 'identity', at: 0 },
  { id: 'featured', at: 1 },
] as const;

export function filmTravel(film: HTMLElement) {
  return film.offsetHeight - (film.firstElementChild?.clientHeight ?? 0);
}

export function filmProgress(film: HTMLElement) {
  const distance = filmTravel(film);
  return distance > 0 ? Math.max(0, Math.min(1, -film.getBoundingClientRect().top / distance)) : 0;
}

export function readingIndex(progress: number) {
  return progress >= .67 ? 1 : 0;
}

export const hemMarks = [.31, .38, .44, .51, .59] as const;

const keys = [
  [0,    .48, .50, -18, 6,  8.45, .532, .60],
  [.21,  .47, .49, -12, 6,  8.35, .536, .59],
  [.45,  .50, .46,   4, 9,  6.75, .57,  .57],
  [.68,  .50, .47,  19, 8,  7.72, .68,  .52],
  [1,    .50, .49,  12, 7,  8.65, .705, .50],
];
function slope(i: number, c: number) {
  if (i === 0 || i === keys.length - 1) return 0;
  const prev = keys[i - 1],
    cur = keys[i],
    next = keys[i + 1];
  const left = cur[0] - prev[0],
    right = next[0] - cur[0];
  const a = (cur[c] - prev[c]) / left,
    b = (next[c] - cur[c]) / right;
  if (a * b <= 0) return 0;
  return (
    (3 * (left + right)) / ((2 * right + left) / a + (right + 2 * left) / b)
  );
}
const slopes = keys.map((key, i) => key.map((_, c) => slope(i, c)));

export function cameraPose(p: number, out: number[]) {
  let i = keys.length - 2;
  while (i > 0 && p < keys[i][0]) i--;
  const a = keys[i],
    b = keys[i + 1],
    span = b[0] - a[0],
    t = (p - a[0]) / span;
  const t2 = t * t,
    t3 = t2 * t;
  for (let c = 1; c < a.length; c++)
    out[c - 1] =
      (2 * t3 - 3 * t2 + 1) * a[c] +
      (t3 - 2 * t2 + t) * span * slopes[i][c] +
      (-2 * t3 + 3 * t2) * b[c] +
      (t3 - t2) * span * slopes[i + 1][c];
}
