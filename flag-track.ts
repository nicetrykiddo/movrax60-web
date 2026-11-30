// The camera positions are the same cloth UVs and orbit angles used to draw
// the editable OpenPencil study. Distances are in the Blender rig's units.
export const stops = [
  { id: 'identity', at: 0, enter: 0 },
  { id: 'weave', at: 0.42, enter: 0.22 },
  { id: 'team', at: 0.79, enter: 0.735 },
  { id: 'contact', at: 1, enter: 0.895 },
] as const;

// A quarter of the original passage completes the orbit from the reverse.
export const filmCycle = 1.25;

export function loopPosition(position: number, length: number) {
  return ((position % length) + length) % length;
}

export function filmProgress() {
  const origin = document.getElementById('identity');
  if (!origin?.offsetTop) return 0;
  return (
    (filmCycle * loopPosition(scrollY, origin.offsetTop)) / origin.offsetTop
  );
}

export function readingIndex(p: number) {
  if (p >= 1.21) return 0;
  let i = stops.length - 1;
  while (i > 0 && p < stops[i].enter) i--;
  return i;
}

const keys = [
  [0, 0.48, 0.5, -18, 6, 7.55, 0.68, 0.5],
  [0.14, 0.55, 0.58, -11, 8, 5.4, 0.69, 0.52],
  [0.26, 0.68, 0.35, 4, 6, 3.65, 0.72, 0.52],
  [0.42, 0.54, 0.085, 17, 12, 2.55, 0.70, 0.58],
  [0.60, 0.87, 0.095, 33, 11, 3.18, 0.69, 0.56],
  [0.69, 0.93, 0.22, 95, 16, 4.2, 0.68, 0.52],
  [0.79, 0.755, 0.284, 151, 13, 3.6, 0.7, 0.51],
  [0.87, 0.72, 0.37, 145, 17, 4.9, 0.70, 0.50],
  [0.94, 0.62, 0.54, 64, 19, 7.1, 0.69, 0.50],
  [1, 0.50, 0.5, 19, 10, 8.3, 0.68, 0.50],
  [1.13, 0.48, 0.5, 9, 7, 8.1, 0.68, 0.50],
  [filmCycle, 0.48, 0.5, -18, 6, 7.55, 0.68, 0.50],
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
