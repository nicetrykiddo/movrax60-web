import type { prepareRoster } from './roster';

type Stats = NonNullable<ReturnType<typeof prepareRoster>[number]['htb']>;

export function History({ data }: { data: Stats }) {
  return (
    <section className="history" aria-label="Hack The Box">
      <h3>Hack The Box</h3>
      <div className="totals">
        <span>{data.events.length} CTFs</span>
        <span>{data.flags.toLocaleString('en-GB')} flags</span>
        <span>{data.points.toLocaleString('en-GB')} points</span>
      </div>
      <ul>
        {data.events.map((event) => (
          <li key={event.title}>
            <span>
              {event.title}
              {event.solo && <small>Solo</small>}
            </span>
            <strong>#{event.place}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
