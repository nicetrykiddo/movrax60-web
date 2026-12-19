import type { Metadata } from 'next';

export const siteOrigin = 'https://www.movrax60.com';
export const pages = {
  '/': {
    title: 'movrax60 — International CTF team',
    description: 'movrax60 is an international capture the flag team. Meet the players, browse CTF results, and read competition field notes.',
  },
  '/results/': {
    title: 'CTF Results — movrax60',
    description: 'Competition results, rankings and scores for movrax60.',
  },
  '/members/': {
    title: 'Members — movrax60',
    description: 'Meet the players on the international movrax60 CTF team and explore their public profiles.',
  },
  '/field-notes/': {
    title: 'Field Notes — movrax60',
    description: 'The Salt Crown, movrax60’s field notes from Cyber Apocalypse CTF 2026.',
  },
};

export function publicPage(path: string) {
  return Object.hasOwn(pages, path);
}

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
