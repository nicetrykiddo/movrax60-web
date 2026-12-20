const inks = ['#f2b481', '#a6baf5', '#8bcebd', '#e69da8', '#c9b4ec', '#c4d492'];

export function Avatar({ id, image }: { id: string; image?: string }) {
  if (image)
    return (
      <img
        className="avatar"
        loading="lazy"
        src={image}
        alt=""
        width={28}
        height={28}
      />
    );
  let seed = 13;
  for (const char of id)
    seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  const color = inks[seed % inks.length];
  let path = '';
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      if (seed < 1900000000) continue;
      path += 'M' + (1 + x) + ' ' + (y + 1) + 'h1v1h-1z';
      if (x !== 2) path += 'M' + (5 - x) + ' ' + (y + 1) + 'h1v1h-1z';
    }
  }
  return (
    <svg
      className="avatar"
      viewBox="0 0 7 7"
      width="28"
      height="28"
      aria-hidden="true"
      style={{ color }}
    >
      <rect
        width="7"
        height="7"
        rx="1.35"
        fill="currentColor"
        fillOpacity=".09"
      />
      <path fill="currentColor" d={path} />
    </svg>
  );
}
