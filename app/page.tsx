import { ArrowDown, ArrowDownRight, ArrowUp, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

import { filmCycle, stops } from '../flag-track';
import records from '../records.json';

function Stop({ index, children }: { index: number; children: ReactNode }) {
  const stop = stops[index];
  return (
    <section
      className="film-stop"
      id={stop.id}
      data-stop={index}
      style={{ '--at': stop.at } as CSSProperties}
    >
      <div className="readout">{children}</div>
    </section>
  );
}
export default function HomePage() {
  return (
    <div className="home">
      <main
        className="film"
        id="main"
        style={{ '--cycle': filmCycle } as CSSProperties}
      >
        <div className="stage-fallback" aria-hidden="true" />
        <div className="mascot-stage" aria-hidden="true">
          <div className="mascot-art">
            <div className="mascot-portrait" />
            <div className="mascot-outline" />
          </div>
        </div>
        <div className="home-intro" hidden>
          <div className="intro-status" role="status">
            Loading the scene
          </div>
          <button type="button" className="intro-skip">
            Skip intro <ArrowUpRight size={15} />
          </button>
        </div>
        <Stop index={0}>
          <p className="eyebrow">International CTF team</p>
          <h1>movrax60</h1>
          <div className="home-navigation">
            <Link href="/results/">
              CTF Results <ArrowUpRight size={15} />
            </Link>
            <Link href="/members/">
              Members <ArrowUpRight size={15} />
            </Link>
            <a href="#weave">
              Follow the mascot <ArrowDown size={15} />
            </a>
          </div>
        </Stop>
        <Stop index={1}>
          <p className="eyebrow">The flag</p>
          <h2>Follow the fold</h2>
          <p className="lede">Drag the silk to move the folds.</p>
          <a className="action primary" href="#team">
            Meet the team <ArrowDownRight />
          </a>
        </Stop>
        <Stop index={2}>
          <p className="eyebrow">
            Members <span>/</span> {records.members.length} players
          </p>
          <h2>Meet the team</h2>
          <p className="lede">Seven players across time zones.</p>
          <Link className="action primary" href="/members/">
            Open Members <ArrowUpRight />
          </Link>
        </Stop>
        <Stop index={3}>
          <p className="eyebrow">Contact</p>
          <h2>Get in touch.</h2>
          <p className="lede">CTF invites, collaborations and hellos.</p>
          <a className="action primary" href={records.source}>
            CTFtime <ArrowUpRight />
          </a>
          <ul className="contact-links">
            {records.contacts.map(({ label, url }) => (
              <li key={label}>
                {url ? <a href={url}>{label} ↗</a> : <span>{label}</span>}
              </li>
            ))}
          </ul>
          {records.contacts.some((c) => !c.url) && (
            <small className="pending">More links coming soon</small>
          )}
        </Stop>
        <button
          className="grab"
          type="button"
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className="film-foot">
          <a className="advance" href="#weave">
            <ArrowDown /> Scroll to explore
          </a>
          <a className="return-top" href="#top">
            <ArrowUp /> Return to the flag
          </a>
        </div>
      </main>
    </div>
  );
}
