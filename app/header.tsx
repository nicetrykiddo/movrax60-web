'use client';

import { usePathname } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { publicPage } from './site-metadata';

export function Header({ name, source }: { name: string; source: string }) {
  const path = usePathname();
  if (!publicPage(path)) return null;
  return (
    <header className="bar">
      <a className="brand" href="/" aria-label={name + ' home'}>
        <img
          src="/scenes/team-logo.webp"
          width={44}
          height={44}
          draggable={false}
          alt=""
        />
      </a>
      <nav aria-label="Main navigation">
        <a
          href="/results/"
          aria-current={path === '/results/' ? 'page' : undefined}
        >
          Results
        </a>
        <a
          href="/members/"
          aria-current={path === '/members/' ? 'page' : undefined}
        >
          Members
        </a>
        <a href="/#contact">Contact</a>
      </nav>
      <a className="external" href={source}>
        CTFtime <ArrowUpRight size={15} />
      </a>
    </header>
  );
}
