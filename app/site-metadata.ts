import type { Metadata } from 'next';

export const siteOrigin = 'https://www.movrax60.com';
export const pages = {
  '/': {
    title: 'movrax60 — International CTF team',
    description: 'movrax60 is an international capture the flag team. Meet the players, browse competition results and contact the team.',
  },
  '/results/': {
    title: 'CTF Results — movrax60',
    description: 'Competition results, rankings and scores for movrax60.',
  },
  '/members/': {
    title: 'Members — movrax60',
    description: 'Meet the players on the international movrax60 CTF team and explore their public profiles.',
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
