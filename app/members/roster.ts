import profiles from '../../profiles.json' with { type: 'json' };

type Profile = {
  name?: string;
  avatar?: string;
  specialities?: string[];
  bio?: string;
  links?: Record<string, string>;
  htb?: {
    flags: number;
    points: number;
    events: {title:string;place:number;solo?:boolean}[];
  };
};

function profileFor(handle: string) {
  const entries: Record<string, Profile> = profiles;
  const profile = Object.hasOwn(entries, handle) ? entries[handle] : undefined;
  const links = Object.entries(profile?.links ?? {}).filter(([label, url]) => {
    if (!label.trim() || typeof url !== 'string') return false;
    try {
      const target = new URL(url);
      return ['https:', 'http:'].includes(target.protocol);
    } catch {
      return false;
    }
  });
  const avatar = profile?.avatar?.trim() || '';
  return {
    name: profile?.name?.trim(),
    htb:profile?.htb,
    avatar: /^(https?:\/\/|\/(?!\/))/.test(avatar) ? avatar : '',
    specialities: profile?.specialities?.filter((item) => item.trim()) ?? [],
    bio: profile?.bio?.trim(),
    links,
  };
}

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
    const id =
      'player-' +
      (handle || label).normalize('NFKC').toLowerCase().replace(/\s+/g, '-');
    if (ids.has(id))
      throw new Error('Use a distinct handle for ' + label + '.');
    ids.add(id);
    const profile = profileFor(handle || label);
    return {
      ...member,
      handle,
      label: profile.name || label,
      specialities: profile.specialities,
      id,
      links: profile.links,
      htb:profile.htb,
      bio: profile.bio || member.bio?.trim() || member.focus,
      image:
        profile.avatar ||
        member.image?.trim() ||
        artwork[index % artwork.length],
    };
  });
}
