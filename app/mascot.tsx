'use client';

import { useEffect, useRef } from 'react';

export function Mascot() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let dispose: (() => void) | undefined;
    let closed = false;
    let pending = false;
    function sync() {
      if (motion.matches) {
        dispose?.();
        dispose = undefined;
      } else if (!pending && !dispose) {
        pending = true;
        import('../world/mascot')
          .then(({ mount }) => {
            if (!closed && !motion.matches) dispose = mount(node);
          })
          .catch(() => {})
          .finally(() => {
            pending = false;
          });
      }
    }
    sync();
    motion.addEventListener('change', sync);
    return () => {
      closed = true;
      motion.removeEventListener('change', sync);
      dispose?.();
    };
  }, []);
  return (
    <div ref={ref} className="mascot" aria-hidden="true">
      <img src="/scenes/team-logo.webp" width={256} height={256} alt="" />
    </div>
  );
}
