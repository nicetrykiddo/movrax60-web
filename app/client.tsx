'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { Story } from '../world/hall';

export function World({ story }: { story: Story }) {
  const route = usePathname();
  const source = JSON.stringify(story);
  const host = useRef<HTMLDivElement>(null);
  const visible = ['', '/members', '/results', '/field-notes'].includes(
    route.replace(/\/$/, ''),
  );
  useEffect(() => {
    const node = host.current;
    if (!visible || !node) return;
    delete node.dataset.failed;
    let active = true;
    let close: (() => void) | undefined;
    import('../textile')
      .then(({ mountTextile }) => {
        if (active) close = mountTextile(node, JSON.parse(source));
      })
      .catch(() => (node.dataset.failed = ''));
    return () => {
      active = false;
      close?.();
    };
  }, [visible, source]);
  useEffect(() => {
    document.dispatchEvent(new Event('flag:route'));
  }, [route]);
  return visible ? (
    <div className="film-viewport" ref={host} aria-hidden="true" />
  ) : null;
}
