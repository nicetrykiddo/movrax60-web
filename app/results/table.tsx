'use client';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import records from '../../records.json';
const events = [
  {
    ...records.spotlight,
    year: Number(records.spotlight.date.split(' ').at(-1)),
  },
  ...records.events,
];
const years = [...new Set(events.map((e) => e.year))].sort((a, b) => b - a);
export function ResultsTable() {
  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(location.search);
      setQuery(params.get('q') ?? '');
      const value = params.get('year') ?? '';
      setYear(years.some((year) => String(year) === value) ? value : '');
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  function filter(nextQuery: string, nextYear: string) {
    setQuery(nextQuery);
    setYear(nextYear);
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
  const visible = events.filter(
    (e) =>
      (!year || +year === e.year) &&
      e.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section id="all-results" className="all-results" tabIndex={-1}>
      <div className="archive-heading">
        <h2>All results</h2>
        <p className="table-count" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'event' : 'events'}
        </p>
      </div>
      <noscript>
        <style>{'.result-filters {display:none}'}</style>
      </noscript>
      <div className="result-filters">
        <label>
          Find an event
          <span className="event-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" value={query} onChange={(e) => filter(e.target.value, year)} />
          </span>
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
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>Year</th>
            <th>Rank</th>
            <th>Points</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((e) => (
            <tr key={e.source}>
              <th scope="row">
                <a href={e.source}>{e.title} <ArrowUpRight size={13} aria-hidden="true" /></a>
                {'report' in e && <small>Player-reported</small>}
              </th>
              <td>{e.year}</td>
              <td>#{e.place}</td>
              <td>{e.points.toLocaleString('en-GB')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!visible.length && (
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
