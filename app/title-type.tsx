import { Fragment } from 'react';

export function TitleWords({ text }: { text: string }) {
  return text.split(' ').map((word, i) => (
    <Fragment key={i}>{i > 0 && ' '}<span className="title-word">{word}</span></Fragment>
  ));
}

// The edition reads like two lines of film credits, even when it wraps at phone widths.
export function SaltTitle({ text }: { text: string }) {
  const lastSpace = text.lastIndexOf(' ');
  if (lastSpace < 0) return <em className="salt-signature">{text}</em>;
  return <><span className="salt-lead">{text.slice(0, lastSpace)}</span>{' '}<em className="salt-signature">{text.slice(lastSpace + 1)}</em></>;
}

export function ProofTitle({ children }: { children: string }) {
  return (
    <span className="proof-title">
      {children}<span className="proof-offset" aria-hidden="true" data-ink={children} />
    </span>
  );
}
