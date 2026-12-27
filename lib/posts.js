import { todayString } from './config';
import { SLUG_RE, countWords } from './text';
import { plainText } from './markdown';
import { ghReadJson, ghWrite, ghDelete, ghList } from './github';

// Posts are JSON files in the GitHub repo: content/posts/<slug>.json
// content/index.json holds every post without its body (one fetch for lists, sitemap, feed).
const DIR = 'content/posts';
const INDEX_PATH = 'content/index.json';
const TTL = 15_000;
let mem = { at: 0, items: null };

export function describeError(e) {
  const msg = String(e?.message || e || 'Unknown error');
  if (!process.env.GITHUB_TOKEN) {
    return 'GitHub is not connected: GITHUB_TOKEN is missing in Vercel environment variables.';
  }
  return `GitHub storage error: ${msg}`;
}

const isLive = (p) => p.published && p.date <= todayString();

// Index entries = post without its body
function summarize(p) {
  const { content, contentHi, ...rest } = p;
  return { ...rest, wordCount: countWords(plainText(content)) };
}

async function writeIndex(items, message = 'Update post index') {
  await ghWrite(INDEX_PATH, JSON.stringify(items), message);
  mem = { at: Date.now(), items };
}

async function rebuildIndex() {
  const names = (await ghList(DIR)).filter((n) => n.endsWith('.json'));
  const posts = (await Promise.all(names.map((n) => ghReadJson(`${DIR}/${n}`).catch(() => null)))).filter(Boolean);
  const items = posts.map(summarize);
  try {
    await writeIndex(items, 'Rebuild post index');
  } catch {
    mem = { at: Date.now(), items }; // still usable even if the commit failed
  }
  return items;
}

async function readIndex({ fresh = false } = {}) {
  if (!fresh && mem.items && Date.now() - mem.at < TTL) return mem.items;
  const data = await ghReadJson(INDEX_PATH);
  const items = Array.isArray(data) ? data : await rebuildIndex();
  mem = { at: Date.now(), items };
  return items;
}

// List of posts (without body), newest first.
export async function getAllPosts({ includeDrafts = false } = {}) {
  let items;
  try {
    items = await readIndex({ fresh: includeDrafts });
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
    const post = await ghReadJson(`${DIR}/${slug}.json`);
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
  await ghWrite(`${DIR}/${post.slug}.json`, JSON.stringify(post, null, 2), `Save post: ${post.slug}`);
  const items = (await readIndex({ fresh: true })).filter((p) => p.slug !== post.slug);
  items.push(summarize(post));
  await writeIndex(items, `Update index: ${post.slug}`);
}

export async function deletePost(slug) {
  await ghDelete(`${DIR}/${slug}.json`, `Delete post: ${slug}`);
  const items = (await readIndex({ fresh: true })).filter((p) => p.slug !== slug);
  await writeIndex(items, `Update index: removed ${slug}`);
}
