import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { World } from './client';
import { prepareRoster } from './members/roster';
import { Header } from './header';
import { RouteMotion } from './route-motion';
import { BrandSymbol } from './brand';
import { siteOrigin } from './site-metadata';
import '../style.css';
import './world.css';

export const metadata: Metadata = {
  title: 'movrax60 — International CTF team',
  metadataBase: new URL(siteOrigin),
  robots: { 'max-image-preview': 'large' },
};
export const viewport: Viewport = {
  themeColor: '#151413',
  viewportFit: 'cover',
};

export const dynamic = 'force-dynamic';
import { getSnapshot } from './admin/storage';
export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { content } = await getSnapshot();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body id="top">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <BrandSymbol />
        <World
          story={{
            name: content.general.name,
            players: prepareRoster(content.members).map(({ label, id }) => ({
              label,
              id,
            })),
            event: content.spotlight.title,
            title: content.note.title,
            rank: content.spotlight.place,
            solved: content.spotlight.solved,
            points: content.spotlight.points,
          }}
        />
        <Header name={content.general.name} media={content.media} />
        {children}
        <RouteMotion />
      </body>
    </html>
  );
}
