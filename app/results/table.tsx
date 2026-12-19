'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Result } from '../results';
export function ResultsTable({
  events,
  compact = false,
  sessions = [],
}: {
  events: Result[];
  sessions?: Result[];
  compact?: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const limit = 5;
  const years = [
    ...new Set(
      [...events, ...sessions].flatMap((e) => (e.year ? [e.year] : [])),
    ),
  ].sort((a, b) => b - a);
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  useEffect(() => {
    if (compact) return;
    const read = () => {
      const params = new URLSearchParams(location.search);
      setQuery(params.get('q') ?? '');
      const value = params.get('year') ?? '';
      setYear(years.some((year) => String(year) === value) ? value : '');
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [compact]);
  function filter(nextQuery: string, nextYear: string) {
    setQuery(nextQuery);
    setYear(nextYear);
    setOffset(0);
    if (compact) return;
    const url = new URL(location.href);
    for (const [name, value] of [
      ['q', nextQuery],
      ['year', nextYear],
    ]) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    url.hash = 'all-results';
    history.replaceState(history.state, '', url);
  }
  const needle = query.trim().toLowerCase();
  function matches(e: Result) {
    return (
      (!year || +year === e.year) &&
      (e.platform + ' ' + e.title).toLowerCase().includes(needle)
    );
  }
  const visible = events.filter(matches);
  const practice = sessions.filter(matches);
  return (
    <section
      id={compact ? 'standings' : 'all-results'}
      aria-label="Competition results"
      className={compact ? 'standings' : 'all-results'}
      tabIndex={-1}
    >
      {!compact && <h2>All results</h2>}
      <noscript>
        <style>{'.result-filters {display:none}'}</style>
      </noscript>
      <div className="result-filters">
        <label>
          Find an event
          <input
            type="search"
            placeholder="Search events"
            value={query}
            onChange={(e) => filter(e.target.value, year)}
          />
        </label>
        <label>
          Year
          <select value={year} onChange={(e) => filter(query, e.target.value)}>
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
      </div>
      {(visible.length > 0 || !practice.length) && (
        <>
          <p className="table-count" aria-live="polite">
            {compact &&
              visible.length > 0 &&
              `${offset + 1}–${Math.min(offset + limit, visible.length)} of `}{' '}
            {visible.length} {visible.length === 1 ? 'event' : 'events'}
          </p>
          <table aria-label="Competitions">
            <thead>
              <tr>
                <th>Event</th>
                <th>Year</th>
                <th>Rank</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {(compact ? visible.slice(offset, offset + limit) : visible).map(
                (e) => (
                  <tr key={e.source || e.title}>
                    <th scope="row">
                      {e.source ? <a href={e.source}>{e.title} ↗</a> : e.title}
                    </th>
                    <td>{e.year ?? '—'}</td>
                    <td>#{e.place}</td>
                    <td>{e.points?.toLocaleString('en-GB') ?? '—'}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </>
      )}
      {practice.length > 0 && (
        <section className="sessions" aria-labelledby="sessions-title">
          <h3 id="sessions-title">Practice, playgrounds &amp; after parties</h3>
          <ul>
            {practice.map((e) => (
              <li key={e.title}>
                <span>{e.title}</span>
                <strong>#{e.place}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      {compact && visible.length > limit && (
        <div className="paging">
          <button
            disabled={offset === 0}
            aria-label="Previous results"
            onClick={() => setOffset(offset - limit)}
          >
            <ArrowLeft />
          </button>
          <button
            disabled={offset + limit >= visible.length}
            aria-label="Next results"
            onClick={() => setOffset(offset + limit)}
          >
            <ArrowRight />
          </button>
        </div>
      )}
      {!visible.length && !practice.length && (
        <p className="empty">
          No matching events.{' '}
          <button
            onClick={() => {
              filter('', '');
            }}
          >
            Clear filters
          </button>
        </p>
      )}
    </section>
  );
}
