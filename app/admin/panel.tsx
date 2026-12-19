'use client';
import { useActionState, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Flag,
  Globe,
  LayoutGrid,
  Link2,
  LogOut,
  Medal,
  Plus,
  Save,
  Search,
  Star,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from '../brand';
import {
  fields,
  labels,
  numeric,
  titles,
  type Section,
  type Content,
} from './model';
import { login, logout, publish } from './actions';

const icons = {
  media: Globe,
  general: LayoutGrid,
  members: Users,
  events: Trophy,
  featured: Star,
  spotlight: Medal,
  note: BookOpen,
  contacts: Link2,
  seo: Search,
};
const hints: Record<Section, string> = {
  media: 'Use a site-relative asset path or a full image or audio URL.',
  general: 'Manage the team identity shown across the site.',
  members: 'Manage player profiles and their order on the roster.',
  events: 'Edit the competitions listed in the results archive.',
  featured:
    'The first two entries appear after the spotlight in the results reel.',
  spotlight: 'Manage the lead competition in the results reel and field note.',
  note: 'Edit the title and story on the Field Notes page.',
  contacts:
    'Add the links shown under Contact. An empty destination hides a link.',
  seo: 'Edit the search and social preview for each public page.',
};
type Row = Record<string, string | number | null | string[] | undefined>;
export function Login({ configured }: { configured: boolean }) {
  const [error, action, busy] = useActionState(login, '');
  return (
    <main id="main" className="desk entry">
      <div className="entry-still" aria-hidden="true" />
      <div className="entry-card">
        <div className="desk-brand">
          <BrandMark /> Site administration
        </div>
        <h1>Editor sign in</h1>
        {configured ? (
          <form action={action}>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'} <ChevronRight size={16} />
            </button>
            {error && <p role="alert">{error}</p>}
          </form>
        ) : (
          <p>
            Set ADMIN_PASSWORD in the server environment and restart the app to
            enable sign in.
          </p>
        )}
        <a href="/">
          Return to site <ArrowUpRight size={16} />
        </a>
      </div>
    </main>
  );
}
export function Editor({
  snapshot,
}: {
  snapshot: { revision: number; content: Content };
}) {
  const [saved, setSaved] = useState(snapshot);
  const [draft, setDraft] = useState(snapshot.content);
  const [section, select] = useState<Section>('general');
  const [selected, setSelected] = useState(0);
  const [status, message] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(saved.content) !== JSON.stringify(draft);
  useEffect(() => {
    if (!dirty) return;
    const prevent = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  const collection = Array.isArray(draft[section]);
  const rows = (collection ? draft[section] : [draft[section]]) as Row[];
  const index = collection ? selected : 0;
  const row = rows[index];
  function change(next: Row[]) {
    setDraft({ ...draft, [section]: collection ? next : next[0] });
    message('');
  }
  function update(key: string, value: Row[string]) {
    const next = rows.slice();
    next[index] = { ...row, [key]: value };
    change(next);
  }
  function add() {
    const entry: Row = {};
    for (const key of fields[section])
      entry[key] = numeric.includes(key)
        ? null
        : key === 'otherTeams'
          ? []
          : '';
    if (section === 'featured') {
      entry.metric = 'place';
      entry.event = draft.events[0]?.source || '';
    }
    change([...rows, entry]);
    setSelected(rows.length);
  }
  function move(offset: number) {
    const next = rows.slice();
    next.splice(index + offset, 0, ...next.splice(index, 1));
    change(next);
    setSelected(index + offset);
  }
  async function save() {
    setBusy(true);
    try {
      const error = await publish(saved.revision, draft);
      if (error) message(error);
      else {
        setSaved({ revision: saved.revision + 1, content: draft });
        message('Changes published.');
      }
    } catch {
      message('Connection interrupted. Reload to check the published version.');
    } finally {
      setBusy(false);
    }
  }
  const canLeave = () =>
    !dirty || window.confirm('Discard unpublished changes?');
  return (
    <main id="main" className="desk workspace">
      <aside>
        <div className="desk-brand">
          <BrandMark />
          {saved.content.general.name}
        </div>
        <p className="rail-label">Administration</p>
        <nav aria-label="Settings sections">
          {(Object.keys(titles) as Section[]).map((key) => {
            const Icon = icons[key];
            return (
              <button
                key={key}
                aria-current={key === section ? 'page' : undefined}
                onClick={() => {
                  select(key);
                  setSelected(0);
                }}
              >
                <Icon size={17} />
                {titles[key]}
              </button>
            );
          })}
        </nav>
        <div className="rail-foot">
          <a href="/" target="_blank" rel="noreferrer">
            <Globe size={16} />
            View live site <ArrowUpRight size={14} />
          </a>
          <button
            disabled={busy}
            onClick={() => {
              if (canLeave()) void logout();
            }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>
      <div className="desk-main">
        <div className="desk-top">
          <span>
            <Flag size={16} /> Site editor
          </span>
          <span className="revision">Revision {saved.revision}</span>
        </div>
        <header key={section}>
          <h1>{titles[section]}</h1>
          <p>{hints[section]}</p>
        </header>
        <fieldset key={section} disabled={busy} className="editor-box">
          {collection && (
            <div className="entry-picker">
              <label>
                Select entry
                <select
                  value={selected}
                  onChange={(e) => setSelected(+e.target.value)}
                >
                  {rows.map((r, i) => (
                    <option key={i} value={i}>
                      {i + 1}.{' '}
                      {String(
                        r.path ||
                          r.title ||
                          r.name ||
                          r.handle ||
                          r.label ||
                          'Untitled',
                      )}
                    </option>
                  ))}
                </select>
              </label>
              {section !== 'seo' && (
                <button onClick={add}>
                  <Plus size={16} /> Add entry
                </button>
              )}
            </div>
          )}
          {row && (
            <div className="field-grid">
              {fields[section].map((key) => {
                const value = row[key] ?? '';
                const name = labels[key] || key[0].toUpperCase() + key.slice(1);
                return (
                  <label key={section + key}>
                    {name}
                    {key === 'event' ? (
                      <select
                        value={String(value)}
                        onChange={(e) => update(key, e.target.value)}
                      >
                        {draft.events.map((ev, i) => (
                          <option key={i} value={ev.source}>
                            {ev.title}
                          </option>
                        ))}
                      </select>
                    ) : key === 'metric' ? (
                      <select
                        value={String(value)}
                        onChange={(e) => update(key, e.target.value)}
                      >
                        <option value="place">Placement</option>
                        <option value="points">Points</option>
                      </select>
                    ) : [
                        'bio',
                        'focus',
                        'description',
                        'recap',
                        'otherTeams',
                      ].includes(key) ? (
                      <textarea
                        rows={3}
                        value={Array.isArray(value) ? value.join('\n') : value}
                        onChange={(e) =>
                          update(
                            key,
                            key === 'otherTeams'
                              ? e.target.value.split('\n')
                              : e.target.value,
                          )
                        }
                      />
                    ) : (
                      <input
                        value={String(value)}
                        type={
                          numeric.includes(key)
                            ? 'number'
                            : key === 'checked'
                              ? 'date'
                              : 'text'
                        }
                        readOnly={key === 'path'}
                        onChange={(e) =>
                          update(
                            key,
                            numeric.includes(key)
                              ? e.target.value === ''
                                ? null
                                : Number(e.target.value)
                              : e.target.value,
                          )
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>
          )}
          {collection && !row && <p>No entries yet.</p>}
          {collection && row && section !== 'seo' && (
            <div className="entry-tools">
              <button disabled={!index} onClick={() => move(-1)}>
                <ArrowUp size={15} />
                Move up
              </button>
              <button
                disabled={index === rows.length - 1}
                onClick={() => move(1)}
              >
                <ArrowDown size={15} />
                Move down
              </button>
              <button
                onClick={() => {
                  change(rows.filter((_, i) => i !== index));
                  setSelected(Math.max(0, index - 1));
                }}
              >
                <X size={15} />
                Remove entry
              </button>
            </div>
          )}
        </fieldset>
        <footer className="publish-bar">
          <div role="status">
            {status ||
              (dirty ? 'Unpublished changes' : 'All changes published')}
          </div>
          <div>
            {dirty && (
              <button
                disabled={busy}
                onClick={() => {
                  if (canLeave()) {
                    setDraft(saved.content);
                    setSelected(0);
                    message('');
                  }
                }}
              >
                Discard
              </button>
            )}
            <button
              className="primary"
              disabled={!dirty || busy}
              onClick={save}
            >
              <Save size={16} />
              {busy ? 'Publishing…' : 'Publish changes'}
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
