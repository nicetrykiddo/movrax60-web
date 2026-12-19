export const stops = [
  { id: 'identity', label: 'Home', at: 0 },
  { id: 'members', label: 'Members', at: 0.25 },
  { id: 'featured', label: 'Results', at: 0.5 },
  { id: 'notes', label: 'Field notes', at: 0.75 },
  { id: 'contact', label: 'Contact', at: 1 },
];

export function chapter(p: number) {
  return Math.max(0, Math.min(4, Math.floor((p + 0.045) * 4)));
}

export function position() {
  const main = document.querySelector('main');
  if (!main) return 0;
  const offset = Math.max(0, -main.getBoundingClientRect().top);
  const screens = offset / Math.max(1, innerHeight);
  if (main.classList.contains('roster'))
    return 0.265 + Math.min(0.055, screens * 0.04);
  if (main.classList.contains('result-room'))
    return 0.493 + Math.min(0.095, screens * 0.043);
  if (main.classList.contains('journal'))
    return 0.77 + Math.min(0.069, screens * 0.09);
  const chapters = main.querySelectorAll<HTMLElement>('.chapter');
  if (!chapters.length) return 0;
  for (let i = 1; i < chapters.length; i++) {
    const end = chapters[i].offsetTop;
    if (offset < end) {
      const start = chapters[i - 1].offsetTop;
      return (
        stops[i - 1].at + (0.25 * (offset - start)) / Math.max(1, end - start)
      );
    }
  }
  return 1;
}
