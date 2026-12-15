'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const REFRESH = 30_000;
const FILTERS = [
  ['all', 'All'],
  ['live', 'Live'],
  ['pre', 'Upcoming'],
  ['post', 'Results'],
];

function when(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
}

function Badge({ team }) {
  return team.logo ? (
    <img className="sc-logo" src={team.logo} alt="" loading="lazy" width="36" height="36" />
  ) : (
    <span className="sc-logo sc-logo-text" aria-hidden="true">{(team.short || team.name).slice(0, 3).toUpperCase()}</span>
  );
}

function Card({ m }) {
  return (
    <article className={`sc-card is-${m.state}`}>
      <header className="sc-top">
        <span className="sc-league">{m.league}</span>
        {m.state === 'live' ? (
          <span className="live-pill"><i className="live-dot" aria-hidden="true" />LIVE</span>
        ) : (
          <span className="sc-state">{m.state === 'post' ? 'Result' : when(m.start)}</span>
        )}
      </header>
      <div className="sc-teams">
        {m.teams.map((t, i) => (
          <div key={i} className={`sc-team${t.winner ? ' is-winner' : ''}`}>
            <Badge team={t} />
            <span className="sc-name">{t.name}</span>
            <span className="sc-score">
              {t.score || (m.state === 'pre' ? '–' : '')}
              {t.detail && <small>{t.detail}</small>}
            </span>
          </div>
        ))}
      </div>
      {(m.status || m.venue) && (
        <footer className="sc-foot">
          {m.status && <span className="sc-status">{m.status}</span>}
          {m.venue && <span className="sc-venue">{m.venue}</span>}
        </footer>
      )}
    </article>
  );
}

export default function LiveScores({ sports, initialSport, initialData }) {
  const [sport, setSport] = useState(initialSport);
  const [filter, setFilter] = useState('all');
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(0);
  const sportRef = useRef(sport);
  sportRef.current = sport;

  const load = useCallback(async (id, quiet) => {
    if (!quiet) setLoading(true);
    try {
      const r = await fetch(`/api/scores?sport=${id}`);
      const j = await r.json();
      if (sportRef.current === id) setData(j);
    } catch {
      if (sportRef.current === id) setData((d) => ({ ...d, error: 'Could not refresh. Retrying…' }));
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  // switching tabs
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    load(sport, false);
  }, [sport, load]);

  // auto-refresh while the tab is visible
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && load(sportRef.current, true), REFRESH);
    const onVis = () => document.visibilityState === 'visible' && load(sportRef.current, true);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  useEffect(() => setNow(data.updatedAt), [data.updatedAt]);

  const all = data.matches || [];
  const liveCount = all.filter((m) => m.state === 'live').length;
  const shown = filter === 'all' ? all : all.filter((m) => m.state === filter);

  return (
    <section aria-label="Live scores">
      <div className="sc-tabs" role="tablist" aria-label="Sport">
        {sports.map((s) => (
          <button key={s.id} role="tab" aria-selected={sport === s.id} className={`nm-btn${sport === s.id ? ' is-on' : ''}`} onClick={() => setSport(s.id)}>
            <span aria-hidden="true">{s.icon}</span> {s.label}
          </button>
        ))}
      </div>

      <div className="sc-bar">
        <div className="sc-filters" role="group" aria-label="Filter matches">
          {FILTERS.map(([id, label]) => (
            <button key={id} className={`nm-chip${filter === id ? ' is-on' : ''}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {id === 'live' && liveCount > 0 && <i className="live-dot" aria-hidden="true" />}
              {label}
              {id === 'live' && liveCount > 0 && <b>{liveCount}</b>}
            </button>
          ))}
        </div>
        <p className="muted sc-updated" aria-live="polite">
          {loading ? 'Updating…' : now ? `Updated ${new Date(now).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true })} · auto-refresh 30s` : ''}
        </p>
      </div>

      {data.error && <p className="sc-note" role="status">{data.error}</p>}

      {shown.length ? (
        <div className="sc-grid">{shown.map((m) => <Card key={`${sport}-${m.id}`} m={m} />)}</div>
      ) : (
        !data.error && <p className="muted sc-empty">{filter === 'live' ? 'No live matches right now.' : 'No matches to show.'}</p>
      )}
    </section>
  );
}
