import { put, list, del } from '@vercel/blob';
import { todayString } from './config';
import { SLUG_RE, countWords } from './text';
import { plainText } from './markdown';

const PREFIX = 'posts/';
const INDEX_PATH = 'meta/index.json';

const bust = (url) => `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;

// Blob token looks like vercel_blob_rw_<storeId>_<secret>. The store id gives us the public
// base URL, so reading a post needs no list() call (list counts as a limited "advanced operation").
function storeBase() {
  const id = (process.env.BLOB_READ_WRITE_TOKEN || '').split('_')[3];
  return id ? `https://${id.toLowerCase()}.public.blob.vercel-storage.com` : '';
}

export function describeError(e) {
  const msg = String(e?.message || e || 'Unknown error');
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return 'Blob storage is not connected: BLOB_READ_WRITE_TOKEN is missing in Vercel environment variables. Reconnect the Blob store (Vercel > Storage) and redeploy.';
  }
  return `Blob storage error: ${msg}`;
}

// null = file does not exist. Any other problem throws, so a storage outage is never mistaken for "no posts".
async function readJson(blob) {
  const r = await fetch(bust(blob.url), { cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`could not read ${blob.pathname || blob.url} (HTTP ${r.status})`);
  return r.json();
}

async function findBlob(path) {
  const base = storeBase();
  if (base) return { url: `${base}/${path}`, pathname: path };
  const res = await list({ prefix: path, limit: 5 });
  return res.blobs.find((b) => b.pathname === path) || null;
}

const isLive = (p) => p.published && p.date <= todayString();

// Index entries = post without its body (keeps list pages, sitemap and feeds to one fetch)
function summarize(p) {
  const { content, ...rest } = p;
  return { ...rest, wordCount: countWords(plainText(content)) };
}

async function writeIndex(items) {
  await put(INDEX_PATH, JSON.stringify(items), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}

async function rebuildIndex() {
  const blobs = [];
  let cursor;
  do {
    const res = await list({ prefix: PREFIX, cursor, limit: 1000 });
    blobs.push(...res.blobs);
    cursor = res.hasMore ? res.cursor : undefined;
  } while (cursor);
  const posts = (await Promise.all(blobs.map((b) => readJson(b).catch(() => null)))).filter(Boolean);
  const items = posts.map(summarize);
  await writeIndex(items);
  return items;
}

async function readIndex() {
  const blob = await findBlob(INDEX_PATH);
  if (!blob) return rebuildIndex();
  const data = await readJson(blob);
  return Array.isArray(data) ? data : rebuildIndex();
}

// List of posts (without body), newest first.
export async function getAllPosts({ includeDrafts = false } = {}) {
  let items;
  try {
    items = await readIndex();
  } catch (e) {
    if (includeDrafts) throw e; // admin must see the real error
    console.error('[posts] getAllPosts failed:', describeError(e));
    return []; // public pages stay up
  }
  return items
    .filter((p) => includeDrafts || isLive(p))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

// One full post, including body.
export async function getPost(slug, { includeDrafts = false } = {}) {
  if (!SLUG_RE.test(slug)) return null;
  try {
    const blob = await findBlob(`${PREFIX}${slug}.json`);
    if (!blob) return null;
    const post = await readJson(blob);
    if (!post) return null;
    if (!includeDrafts && !isLive(post)) return null;
    return post;
  } catch (e) {
    if (includeDrafts) throw e;
    console.error('[posts] getPost failed:', describeError(e));
    return null;
  }
}

export async function savePost(post) {
  await put(`${PREFIX}${post.slug}.json`, JSON.stringify(post), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
  const items = (await readIndex()).filter((p) => p.slug !== post.slug);
  items.push(summarize(post));
  await writeIndex(items);
}

export async function deletePost(slug) {
  const blob = await findBlob(`${PREFIX}${slug}.json`);
  if (blob) await del(blob.url);
  const items = (await readIndex()).filter((p) => p.slug !== slug);
  await writeIndex(items);
}
