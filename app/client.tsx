'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { attachInterface } from '../main';

export function SceneClient() {
  const pathname = usePathname();

  useEffect(() => attachInterface(), [pathname]);

  useEffect(() => {
    if (pathname !== '/') return;

    let disposed = false;
    let close: (() => void) | undefined;

    import('../textile')
      .then(({ mountTextile }) => {
        if (!disposed) close = mountTextile();
      })
      .catch(() => {});

    return () => {
      disposed = true;
      close?.();
    };
  }, [pathname]);

  return null;
}
