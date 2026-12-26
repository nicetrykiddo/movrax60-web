type Member = {
  name?: string;
  specialities?: string[];
  links?: Record<string, string>;
  handle?: string;
  bio?: string;
  image?: string;
  profile?: string;
  since?: string;
  focus?: string;
  otherTeams?: string[];
};

export function prepareRoster(members: readonly Member[]) {
  const ids = new Set<string>();
  return members.map((member) => {
    const handle = member.handle?.trim();
    const label = member.name?.trim() || handle;
    if (!label) throw new Error('A roster entry needs a name or handle.');
    const id =
      'player-' +
      (handle || label).normalize('NFKC').toLowerCase().replace(/\s+/g, '-');
    if (ids.has(id))
      throw new Error('Use a distinct handle for ' + label + '.');
    ids.add(id);
    const links = Object.entries(member.links ?? {}).filter(([label, url]) => {
      if (!label.trim() || typeof url !== 'string') return false;
      try {
        const target = new URL(url);
        return ['https:', 'http:'].includes(target.protocol);
      } catch {
        return false;
      }
    });

    return {
      ...member,
      handle,
      label,
      specialities: member.specialities?.filter((item) => item.trim()) ?? [],
      id,
      links,

      bio: member.bio?.trim() || member.focus,
      image: member.image?.trim(),
    };
  });
}
