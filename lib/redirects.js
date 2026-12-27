import { permanentRedirect, redirect } from 'next/navigation';
import { ghReadJson, ghWrite } from './github';
import { SITE_URL } from './config';

// Redirects are managed in Admin → Redirects and saved in Git (content/redirects.json)
const PATH = 'content/redirects.json';
const TTL = 30_000;
let mem = { at: 0, data: null };

export async function loadRedirects({ fresh = false } = {}) {
  if (!fresh && mem.data && Date.now() - mem.at < TTL) return mem.data;
  let data;
  try {
    data = await ghReadJson(PATH);
  } catch (e) {
    if (fresh) throw e; // admin must see the error, or saving could wipe the list
    return mem.data || [];
  }
  mem = { at: Date.now(), data: Array.isArray(data) ? data : [] };
  return mem.data;
}

// "https://shrikant.sbs/blog/a/?x=1" -> "/blog/a"
function cleanPath(v) {
  let s = String(v || '').trim();
  if (s.startsWith(SITE_URL)) s = s.slice(SITE_URL.length);
  s = s.split(/[?#]/)[0].replace(/\/+$/, '');
  return s.startsWith('/') || !s ? s : `/${s}`;
}

export function cleanRedirects(input) {
  if (!Array.isArray(input)) throw new Error('Invalid request.');
  const out = [];
  const used = new Set();
  for (const r of input.slice(0, 500)) {
    const rawFrom = String(r?.from || '').trim();
    const rawTo = String(r?.to || '').trim();
    if (!rawFrom && !rawTo) continue;
    if (!rawFrom || !rawTo) throw new Error('Fill both "from" and "to" in every row.');
    const from = cleanPath(rawFrom);
    if (!from || from.startsWith('//') || /^\/https?:/.test(from)) throw new Error(`"From" must be a link on this site: ${rawFrom}`);
    if (/^\/(admin|api|category|tag|images|about|contact|privacy|search|sports)(\/|$)/.test(from)) throw new Error(`This page cannot be redirected: ${from}`);
    let to = /^https?:\/\//.test(rawTo) && !rawTo.startsWith(SITE_URL) ? rawTo : cleanPath(rawTo) || '/';
    if (to.startsWith('//')) throw new Error(`Invalid "to" link: ${rawTo}`);
    if (used.has(from)) throw new Error(`"${from}" is listed twice.`);
    used.add(from);
    out.push({ from, to, temporary: Boolean(r?.temporary) });
  }
  const map = new Map(out.map((r) => [r.from, r.to]));
  for (const r of out) {
    const seen = new Set();
    for (let p = r.from; map.has(p); p = map.get(p)) {
      if (seen.has(p)) throw new Error(`Redirect loop at ${p}.`);
      seen.add(p);
    }
  }
  return out;
}

export async function saveRedirects(list) {
  await ghWrite(PATH, JSON.stringify(list, null, 2), 'Update redirects');
  mem = { at: Date.now(), data: list };
}

// Call at the top of a page: sends the visitor on if this address has a redirect
export async function applyRedirect(parts) {
  const path = `/${parts.join('/')}`;
  const hit = (await loadRedirects()).find((r) => r.from === path);
  if (!hit) return;
  if (hit.temporary) redirect(hit.to);
  permanentRedirect(hit.to);
}
