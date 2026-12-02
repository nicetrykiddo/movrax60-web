import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SceneClient } from './client';
import { Header } from './header';
import { RouteMotion } from './route-motion';
import { BrandSymbol } from './brand';
import { siteOrigin } from './site-metadata';
import '../style.css';
import './lettering.css';

export const metadata: Metadata = {
  title: 'movrax60 — International CTF team',
  metadataBase: new URL(siteOrigin),
  robots: { 'max-image-preview': 'large' },
};
export const viewport: Viewport = {
  themeColor: '#151413',
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body id="top">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <BrandSymbol />
        <Header />
        {children}
        <SceneClient />
        <RouteMotion />
      </body>
    </html>
  );
}
