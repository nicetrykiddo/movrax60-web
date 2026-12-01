type Member = {
  name?: string;
  handle?: string;
  bio?: string;
  image?: string;
  profile?: string;
  since?: string;
  focus?: string;
  otherTeams?: string[];
};

const artwork = [
  '/scenes/roster/stitch.webp',
  '/scenes/roster/copper.webp',
  '/scenes/roster/rain.webp',
  '/scenes/roster/glass.webp',
  '/scenes/roster/key.webp',
  '/scenes/roster/hem.webp',
  '/scenes/roster/film.webp',
  '/scenes/roster/metal.webp',
];

export function prepareRoster(members: readonly Member[]) {
  const ids = new Set<string>();
  return members.map((member, index) => {
    const handle = member.handle?.trim();
    const label = member.name?.trim() || handle;
    if (!label) throw new Error('A roster entry needs a name or handle.');
    const id = 'player-' + (handle || label).normalize('NFKC').toLowerCase().replace(/\s+/g, '-');
    if (ids.has(id)) throw new Error('Use a distinct handle for ' + label + '.');
    ids.add(id);
    return {
      ...member,
      handle,
      label,
      id,
      bio: member.bio?.trim() || member.focus,
      image: member.image?.trim() || artwork[index % artwork.length],
    };
  });
}
