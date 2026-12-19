import type { Metadata } from 'next';

export const siteOrigin = 'https://www.movrax60.com';
export const pages = {
  '/': {
    title: 'movrax60 — International CTF team',
    description: 'movrax60 is an international capture the flag team. Meet the players, browse CTF results, and read competition field notes.',
  },
  '/results/': {
    title: 'CTF Results — movrax60',
    description: 'Browse movrax60’s capture the flag competition placements and scores, with links to event scoreboards and player reports.',
  },
  '/members/': {
    title: 'Members — movrax60',
    description: 'Meet the players on the international movrax60 CTF team and explore their public profiles.',
  },
  '/field-notes/': {
    title: 'Field Notes — movrax60',
    description: 'Read The Salt Crown, movrax60’s field note on the 2026 Cyber Apocalypse CTF, with the event and player report.',
  },
};

export function pageMetadata(path: keyof typeof pages, page = pages[path], name = 'movrax60', shareImage = '/scenes/share-card.jpg'): Metadata {
  const image = {
    url: shareImage,
    width: 1200,
    height: 630,
    alt: 'The red movrax60 flag with its cloaked mascot',
  };
  return {
    title: page.title, description: page.description,
    alternates: { canonical: path },
    openGraph: { ...page, type: 'website', url: path, siteName: name, images: [image] },
    twitter: { ...page, card: 'summary_large_image', images: [image] },
  };
}
