import type { CSSProperties } from 'react';

export function Masthead({ name }: { name: string }) {
  return (
    <span className="mast-lettering" aria-hidden="true">
      {Array.from(name).map((letter, index) => (
        <span key={index} style={{ '--letter': index } as CSSProperties}>
          {letter}
        </span>
      ))}
    </span>
  );
}
