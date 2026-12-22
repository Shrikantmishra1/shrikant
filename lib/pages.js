import { cache } from 'react';
import { ghReadJson, ghWrite } from './github';
import { SITE_URL, todayString } from './config';
import { getSettings } from './settings';
import { absoluteUrl, ogImage, pageMeta } from './seo';
import { renderMarkdown, extractVideos, parseVideo } from './markdown';

// About / Contact / Privacy are editable in Admin → Pages and saved in Git (content/pages.json).
// A blank field means "use the default text below".
const PATH = 'content/pages.json';
const TTL = 30_000;
let mem = { at: 0, data: null };

export const PAGE_KEYS = ['about', 'contact', 'privacy'];
export const PAGE_INFO = {
  about: { path: '/about', label: 'About', schema: 'AboutPage' },
  contact: { path: '/contact', label: 'Contact', schema: 'ContactPage' },
  privacy: { path: '/privacy', label: 'Privacy Policy', schema: 'WebPage' },
};
export const CONTACT_FIELDS = ['email', 'phone', 'address', 'hours'];
export const TOKENS = ['siteName', 'authorName', 'siteUrl', 'email', 'analytics'];

export function defaults() {
  return {
    about: {
      title: 'About us',
      description: 'Who we are and why {{siteName}} exists.',
      body: `## Welcome to {{siteName}}

{{siteName}} is an independent news and blog site written by {{authorName}}. We publish clear, honest and timely stories so you can stay informed without the noise.

## What we do

- Report on local and national events
- Explain the background, not only the headline
- Correct mistakes quickly and openly

## Our promise

We try to check facts before we publish. If we get something wrong, tell us and we will fix it. You can reach us on the [contact page](/contact).

Thank you for reading.`,
    },
    contact: {
      title: 'Contact us',
      description: 'Get in touch with {{siteName}}: news tips, corrections, feedback and business enquiries.',
      body: `Have a news tip, a correction or just want to say hello? We read every message and reply as soon as we can.

## What to write to us about

- News tips and story ideas
- Corrections and feedback
- Advertising and partnerships`,
      email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '',
      phone: '',
      address: '',
      hours: '',
    },
    privacy: {
      title: 'Privacy Policy',
      description: 'How {{siteName}} handles your information, cookies and analytics.',
      body: `This Privacy Policy explains what information {{siteName}} ({{siteUrl}}) collects and how it is used. By using this site you agree to this policy.

## Information we collect

We do not ask you to create an account to read this site. We only receive the information you choose to send us, for example when you email us.

## Analytics and cookies

{{analytics}}

## Links to other sites

Posts may link to other websites. We are not responsible for their content or privacy practices, so please read their policies.

## Embedded content and ads

Some pages may include content from third parties such as YouTube or X. These services may set their own cookies. If we show ads in the future, ad partners may use cookies to show relevant ads.

## Children

This site is not meant for children under 13 and we do not knowingly collect their data.

## Your choices

You can block or delete cookies in your browser settings. You can also write to us and ask us to delete any message you sent us.

## Changes to this policy

We may update this policy from time to time. The date at the top of the page shows when it last changed.

## Contact

Questions about this policy? Write to {{email}} or use the [contact page](/contact).`,
    },
  };
}

const FIELDS = {
  about: ['title', 'description', 'body'],
  contact: ['title', 'description', 'body', ...CONTACT_FIELDS],
  privacy: ['title', 'description', 'body'],
};

const RESERVED = ['about','contact','privacy','admin','api','blog','category','tag','sports','feed','sitemap','robots','manifest','icon','images','menu','custom','constructor','prototype'];
const DEFAULT_MENU = [
  { label: 'About', href: '/about', header: false, footer: true },
  { label: 'Contact', href: '/contact', header: false, footer: true },
  { label: 'Privacy Policy', href: '/privacy', header: false, footer: true },
];
const seoFields = (p) => ({ seoTitle: p?.seoTitle || '', image: p?.image || '', noindex: !!p?.noindex });

function merge(stored) {
  const d = defaults();
  const out = {};
  for (const k of PAGE_KEYS) {
    out[k] = { ...d[k], updatedAt: '' };
    for (const f of FIELDS[k]) {
      const v = stored?.[k]?.[f];
      if (typeof v === 'string' && v.trim()) out[k][f] = v.trim();
    }
    const u = stored?.[k]?.updatedAt;
    if (typeof u === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(u)) out[k].updatedAt = u;
    Object.assign(out[k], seoFields(stored?.[k]));
  }
  out.custom = Array.isArray(stored?.custom) ? stored.custom : [];
  out.menu = Array.isArray(stored?.menu) ? stored.menu : DEFAULT_MENU;
  return out;
}

async function readStored() {
  try {
    return await ghReadJson(PATH);
  } catch {
    return null; // never break the site because pages could not load
  }
}

// strict: a failed read must stop a save, or custom pages could be overwritten
export async function getStoredPages() {
  return (await ghReadJson(PATH)) || {};
}

export const getPages = cache(async () => {
  if (mem.data && Date.now() - mem.at < TTL) return mem.data;
  const data = merge(await readStored());
  mem = { at: Date.now(), data };
  return data;
});

// ---------- text with {{tokens}} ----------
export function tokenValues(s, page) {
  const email = page?.email || '';
  return {
    siteName: s.siteName,
    authorName: s.authorName,
    siteUrl: SITE_URL,
    email: email || 'our contact page',
    analytics: s.gaId
      ? 'We use Google Analytics to understand how visitors use this site, for example which posts are read the most. It uses cookies and collects anonymous information such as pages visited, device type and approximate location. We do not use it to identify you personally. You can opt out with the [Google Analytics opt-out add-on](https://tools.google.com/dlpage/gaoptout).'
      : 'This site does not currently use analytics or tracking cookies. Our hosting provider may keep basic server logs (such as IP address and browser type) for security and performance.',
  };
}

export function fill(text, values) {
  return String(text || '').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in values ? values[k] : m));
}

export async function loadPage(key) {
  const [s, pages] = await Promise.all([getSettings(), getPages()]);
  const custom = pages.custom.find((p) => p.slug === key && !p.draft);
  const page = PAGE_KEYS.includes(key) ? pages[key] : custom;
  if (!page) return null;
  const v = tokenValues(s, pages.contact);
  return {
    s,
    key,
    info: PAGE_INFO[key] || { path: `/${key}`, label: page.title, schema: 'WebPage' },
    seoTitle: fill(page.seoTitle, v),
    image: page.image,
    noindex: page.noindex,
    videos: extractVideos(page.video ? `@[${page.title.replace(/[\[\]]/g, '')}](${page.video})\n${page.body}` : page.body),
    videoHtml: page.video ? renderMarkdown(`@[](${page.video})`).replace('<video ', page.image ? `<video poster="${encodeURI(page.image)}" ` : '<video ') : '',
    series: page.series || 'Videos',
    playlist: page.video ? videoPages(pages).filter((p) => p.series === (page.series || 'Videos')) : [],
    title: fill(page.title, v),
    description: fill(page.description, v),
    html: renderMarkdown(fill(page.body, v)),
    updatedAt: page.updatedAt,
    contact: pages.contact,
  };
}

export async function pageMetadata(key) {
  const p = await loadPage(key);
  if (!p) return { title: 'Page not found', robots: { index: false } };
  const { s, title, seoTitle, description, info, image, noindex } = p;
  return pageMeta({
    s,
    title: seoTitle || title,
    description,
    path: info.path,
    image: image ? absoluteUrl(image) : s.defaultOgImage || ogImage(title),
    noindex,
  });
}

function videoPages(pages) {
  return pages.custom
    .filter((p) => p.video && !p.draft)
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
    .map((p) => ({ series: p.series || 'Videos', duration: p.duration || '', slug: p.slug, title: p.title, featured: p.featured, date: p.publishedAt, thumb: p.image || parseVideo(p.video)?.thumb || '' }));
}

export async function getFeaturedVideos() {
  return videoPages(await getPages()).filter((p) => p.featured).slice(0, 4);
}

export async function getMenu() {
  const { menu, custom } = await getPages();
  const hidden = new Set(custom.filter((p) => p.draft).map((p) => `/${p.slug}`));
  return menu.filter((m) => !hidden.has(m.href));
}

// ---------- validation (admin) ----------
const str = (v, n) => String(v ?? '').trim().slice(0, n);

function cleanSeo(src) {
  const image = str(src.image, 500);
  return { seoTitle: str(src.seoTitle, 100), image: /^(\/images\/|https:\/\/)\S+$/.test(image) ? image : '', noindex: !!src.noindex };
}

export function cleanPages(b, previous = {}) {
  const out = {};
  const today = todayString();
  for (const k of PAGE_KEYS) {
    const src = b?.[k] || {};
    const page = {
      title: str(src.title, 100),
      description: str(src.description, 300),
      body: str(src.body, 20000),
    };
    if (k === 'contact') {
      const email = str(src.email, 120);
      if (email && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(email)) throw new Error('Contact email does not look right.');
      page.email = email;
      page.phone = str(src.phone, 40).replace(/[^\d+()\-.\s]/g, '');
      page.address = str(src.address, 250);
      page.hours = str(src.hours, 120);
    }
    const before = previous?.[k] || {};
    const changed = FIELDS[k].some((f) => (before[f] || '') !== (page[f] || ''));
    page.updatedAt = changed ? today : before.updatedAt || '';
    const seo = cleanSeo(src);
    if (JSON.stringify(seo) !== JSON.stringify(seoFields(before))) page.updatedAt = today;
    out[k] = { ...page, ...seo };
  }

  const seen = new Set();
  out.custom = (Array.isArray(b?.custom) ? b.custom : []).slice(0, 100).map((src) => {
    const title = str(src.title, 100);
    const slug = str(src.slug || title, 80).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!title || !slug) throw new Error('Every page needs a title and an English web address (slug).');
    if (RESERVED.includes(slug)) throw new Error(`"/${slug}" is already used by the site. Pick another address.`);
    if (seen.has(slug)) throw new Error(`Two pages use "/${slug}".`);
    seen.add(slug);
    const video = str(src.video, 500);
    if (video && !parseVideo(video)) throw new Error(`"${title}": use a YouTube, Vimeo or https .mp4 video link.`);
    const publishedAt = previous?.custom?.find((p) => p.slug === slug)?.publishedAt || today;
    const page = { series: str(src.series, 40), duration: str(src.duration, 8), video, featured: !!video && !!src.featured, publishedAt, slug, title, description: str(src.description, 300), body: str(src.body, 20000), draft: !!src.draft, ...cleanSeo(src) };
    const before = previous?.custom?.find((p) => p.slug === slug);
    const same = before && JSON.stringify({ ...page, updatedAt: before.updatedAt }) === JSON.stringify(before);
    return { ...page, updatedAt: same ? before.updatedAt : today };
  });

  out.menu = (Array.isArray(b?.menu) ? b.menu : []).slice(0, 30).map((m) => {
    const label = str(m.label, 40);
    const href = str(m.href, 300);
    if (!label || !/^(\/(?!\/)|https?:\/\/)\S*$/.test(href)) throw new Error('Each menu item needs a name and a link starting with / or https://');
    return { label, href, header: !!m.header, footer: !!m.footer };
  });
  return out;
}

export async function savePages(clean) {
  await ghWrite(PATH, JSON.stringify(clean, null, 2), 'Update site pages');
  mem = { at: Date.now(), data: merge(clean) };
}
