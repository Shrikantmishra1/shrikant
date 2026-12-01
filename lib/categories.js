import { cache } from 'react';
import { ghReadJson, ghWrite } from './github';
import { SLUG_RE, slugify } from './text';

// Categories are managed in Admin → Categories and saved in Git (content/categories.json).
// Each post can have one category (stored as its slug). Order here = order in the menu.
const PATH = 'content/categories.json';
const TTL = 30_000;
const MAX = 30;
let mem = { at: 0, data: null };

export const DEFAULT_CATEGORIES = [
  { slug: 'politics', name: 'Politics', description: 'Government, elections, policy and political developments.' },
  { slug: 'latest-news', name: 'Latest News', description: 'The newest stories as they happen.' },
  { slug: 'tech-news', name: 'Tech News', description: 'Technology, gadgets, apps, AI and the internet.' },
];

export const categoryPath = (slug) => `/category/${slug}`;

async function readStored() {
  try {
    return await ghReadJson(PATH);
  } catch {
    return null; // never break the site because categories could not load
  }
}

function normalize(stored) {
  // no file yet = defaults. A saved list (even an empty one) is respected.
  if (!Array.isArray(stored)) return DEFAULT_CATEGORIES;
  return stored.filter((c) => c && SLUG_RE.test(c.slug || '') && c.name);
}

export async function loadCategories({ fresh = false } = {}) {
  if (!fresh && mem.data && Date.now() - mem.at < TTL) return mem.data;
  const data = normalize(await readStored());
  mem = { at: Date.now(), data };
  return data;
}

export const getCategories = cache(() => loadCategories());

export const findCategory = (list, slug) => list.find((c) => c.slug === slug) || null;

// ---------- validation (admin) ----------
const str = (v, n) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);

export function cleanCategories(input) {
  if (!Array.isArray(input)) throw new Error('Invalid request.');
  if (input.length > MAX) throw new Error(`You can have up to ${MAX} categories.`);
  const used = new Set();
  const out = [];
  for (const raw of input) {
    const name = str(raw?.name, 40);
    if (!name) continue; // skip empty rows
    let slug = SLUG_RE.test(raw?.slug || '') ? raw.slug : slugify(name) || `category-${out.length + 1}`;
    const base = slug;
    for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
    used.add(slug);
    out.push({ slug, name, description: str(raw?.description, 200) });
  }
  return out;
}

export async function saveCategories(clean) {
  await ghWrite(PATH, JSON.stringify(clean, null, 2), 'Update categories');
  mem = { at: Date.now(), data: clean };
}
