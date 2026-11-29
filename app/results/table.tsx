'use client';
import { useState } from 'react';
import records from '../../records.json';
const events = [{ ...records.spotlight, year: Number(records.spotlight.date.split(' ').at(-1)) }, ...records.events];
const years = [...new Set(events.map(e => e.year))].sort((a,b) => b-a);
export function ResultsTable() {
  const [query,setQuery] = useState('');
  const [year,setYear] = useState('');
  const visible = events.filter(e => (!year || +year === e.year) && e.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <section id="all-results" className="all-results" tabIndex={-1}>
    <h2>All results</h2>
    <div className="result-filters">
      <label>Find an event<input type="search" placeholder="Search events" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label>Year<select value={year} onChange={e=>setYear(e.target.value)}><option value="">All years</option>{years.map(y=><option key={y}>{y}</option>)}</select></label>
    </div>
    <p className="table-count" aria-live="polite">{visible.length} {visible.length===1?'event':'events'}</p>
    <table><thead><tr><th>Event</th><th>Year</th><th>Rank</th><th>Points</th></tr></thead>
    <tbody>{visible.map(e=><tr key={e.source}><th scope="row"><a href={e.source}>{e.title} ↗</a>{'report' in e && <small>Player-reported</small>}</th><td>{e.year}</td><td>#{e.place}</td><td>{e.points.toLocaleString('en-GB')}</td></tr>)}</tbody></table>
    {!visible.length && <p className="empty">No matching events. <button onClick={()=>{setQuery('');setYear('')}}>Clear filters</button></p>}
  </section>;
}
