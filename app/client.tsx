'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { publicPage } from './site-metadata';

export function World() {
  const route = usePathname();

  const host = useRef<HTMLDivElement>(null);
  const visible = publicPage(route);
  useEffect(() => {
    const node = host.current;
    if (!visible || !node) return;
    delete node.dataset.failed;
    let active = true;
    let close: (() => void) | undefined;
    import('../textile')
      .then(({ mountTextile }) => {
        if (active) close = mountTextile(node);
      })
      .catch(() => (node.dataset.failed = ''));
    return () => {
      active = false;
      close?.();
    };
  }, [visible]);
  useEffect(() => {
    document.dispatchEvent(new Event('flag:route'));
  }, [route]);
  return visible ? (
    <div className="film-viewport" ref={host} aria-hidden="true" />
  ) : null;
}
