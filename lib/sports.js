// Live scores for the /sports page. All sources are free:
//  - Cricket : CricAPI free tier if CRICAPI_KEY is set (https://www.cricapi.com, 100 hits/day),
//              otherwise ESPNcricinfo's public JSON (no key).
//  - Football / Basketball : ESPN's public scoreboard JSON (no key).
// Results are cached in memory for a short time so many visitors = few upstream requests.

export const SPORTS = [
  { id: 'cricket', label: 'Cricket', icon: '🏏' },
  { id: 'football', label: 'Football', icon: '⚽' },
  { id: 'basketball', label: 'Basketball', icon: '🏀' },
];

const TTL = 25_000; // ms
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; ShrikantSBS/1.0)', Accept: 'application/json' };
const cache = new Map(); // sport -> { at, data }

async function getJson(url, ms = 6000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: UA, signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

const str = (v) => (v == null ? '' : String(v));

// ---------- Cricket ----------
async function cricapi(key) {
  const j = await getJson(`https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(key)}&offset=0`);
  if (j.status && j.status !== 'success') throw new Error(j.reason || 'CricAPI error');
  return (j.data || []).map((m) => {
    const info = m.teamInfo || [];
    const teams = (m.teams || []).map((name, i) => {
      const ti = info.find((x) => x.name === name) || {};
      const norm = (x) => str(x).toLowerCase().replace(/\s+inning\s*\d*$/i, '').trim();
      const sc = (m.score || []).filter((s) => norm(s.inning) === name.toLowerCase());
      return {
        name,
        short: ti.shortname || name.slice(0, 3).toUpperCase(),
        logo: ti.img || '',
        score: sc.map((s) => `${s.r}/${s.w}`).join(' & '),
        detail: sc.length ? `(${sc[sc.length - 1].o} ov)` : '',
      };
    });
    const state = m.matchEnded ? 'post' : m.matchStarted ? 'live' : 'pre';
    return {
      id: str(m.id),
      league: [m.matchType && String(m.matchType).toUpperCase(), m.name?.split(',').slice(1).join(',').trim()].filter(Boolean).join(' · '),
      state,
      status: str(m.status),
      start: m.dateTimeGMT ? new Date(`${m.dateTimeGMT}Z`).toISOString() : null,
      venue: str(m.venue),
      teams,
    };
  });
}

async function cricinfo() {
  const j = await getJson('https://hs-consumer-api.espncricinfo.com/v1/pages/matches/current?lang=en&latest=true');
  return (j.matches || []).map((m) => {
    const st = str(m.state).toUpperCase();
    const state = st === 'LIVE' ? 'live' : st === 'POST' ? 'post' : 'pre';
    const teams = (m.teams || []).map((t) => {
      const tm = t.team || {};
      return {
        name: tm.longName || tm.name || '',
        short: tm.abbreviation || (tm.name || '').slice(0, 3).toUpperCase(),
        logo: '', // cricinfo image URLs need their own CDN rules; the short-code badge is used instead
        score: str(t.score),
        detail: t.scoreInfo ? `(${t.scoreInfo} ov)` : '',
      };
    });
    return {
      id: str(m.objectId || m.slug),
      league: [m.format, m.series?.alternateName || m.series?.name].filter(Boolean).join(' · '),
      state,
      status: str(m.statusText || m.status),
      start: m.startTime || null,
      venue: m.ground?.name || '',
      teams,
    };
  });
}

async function fetchCricket() {
  const key = process.env.CRICAPI_KEY;
  if (key) {
    try {
      return await cricapi(key);
    } catch {
      /* fall through to the keyless source */
    }
  }
  return cricinfo();
}

// ---------- ESPN scoreboards (football, basketball) ----------
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports';
const FOOTBALL_LEAGUES = [
  ['eng.1', 'Premier League'],
  ['esp.1', 'La Liga'],
  ['ita.1', 'Serie A'],
  ['ger.1', 'Bundesliga'],
  ['fra.1', 'Ligue 1'],
  ['uefa.champions', 'Champions League'],
  ['ind.1', 'Indian Super League'],
];

function liveStatus(e, s, state) {
  if (state !== 'live') return s.shortDetail || s.detail || '';
  const clock = e.status?.displayClock;
  const note = s.shortDetail && /half|ft|ht|q\d|ot/i.test(s.shortDetail) ? s.shortDetail : '';
  return [clock, note].filter(Boolean).join(' · ') || 'Live';
}

function fromEspn(events, league) {
  return (events || []).map((e) => {
    const c = e.competitions?.[0] || {};
    const s = e.status?.type || {};
    const state = s.state === 'in' ? 'live' : s.state === 'post' ? 'post' : 'pre';
    const teams = (c.competitors || [])
      .slice()
      .sort((a, b) => (a.homeAway === 'home' ? -1 : 1) - (b.homeAway === 'home' ? -1 : 1))
      .map((t) => ({
        name: t.team?.displayName || t.team?.name || '',
        short: t.team?.abbreviation || '',
        logo: t.team?.logo || '',
        score: state === 'pre' ? '' : str(t.score),
        detail: '',
        winner: !!t.winner,
      }));
    return {
      id: str(e.id),
      league,
      state,
      status: liveStatus(e, s, state),
      start: e.date || null,
      venue: c.venue?.fullName || '',
      teams,
    };
  });
}

async function fetchFootball() {
  const res = await Promise.allSettled(
    FOOTBALL_LEAGUES.map(async ([slug, name]) => fromEspn((await getJson(`${ESPN}/soccer/${slug}/scoreboard`)).events, name))
  );
  if (res.every((r) => r.status === 'rejected')) throw new Error('Football feed unavailable');
  return res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

async function fetchBasketball() {
  const j = await getJson(`${ESPN}/basketball/nba/scoreboard`);
  return fromEspn(j.events, 'NBA');
}

const FETCHERS = { cricket: fetchCricket, football: fetchFootball, basketball: fetchBasketball };
const ORDER = { live: 0, pre: 1, post: 2 };

function sortMatches(list) {
  return list.slice().sort((a, b) => {
    if (ORDER[a.state] !== ORDER[b.state]) return ORDER[a.state] - ORDER[b.state];
    const ta = a.start ? Date.parse(a.start) : 0;
    const tb = b.start ? Date.parse(b.start) : 0;
    return a.state === 'post' ? tb - ta : ta - tb; // upcoming: soonest first; finished: latest first
  });
}

// Never throws: returns { matches, error, updatedAt }. Serves stale data if the source is down.
export async function getScores(sport) {
  const fetcher = FETCHERS[sport];
  if (!fetcher) return { matches: [], error: 'Unknown sport', updatedAt: Date.now() };
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  try {
    const matches = sortMatches(await fetcher()).slice(0, 60);
    const data = { matches, error: null, updatedAt: Date.now() };
    cache.set(sport, { at: Date.now(), data });
    return data;
  } catch (e) {
    if (hit) return { ...hit.data, error: 'Showing last known scores' };
    return { matches: [], error: 'Live scores are unavailable right now. Please try again shortly.', updatedAt: Date.now() };
  }
}

export async function getLiveCount() {
  const all = await Promise.all(SPORTS.map((s) => getScores(s.id)));
  return all.reduce((n, d) => n + d.matches.filter((m) => m.state === 'live').length, 0);
}
