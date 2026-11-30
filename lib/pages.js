import { cache } from 'react';
import { ghReadJson, ghWrite } from './github';
import { SITE_URL, todayString } from './config';
import { getSettings } from './settings';
import { absoluteUrl, ogImage, pageMeta } from './seo';
import { renderMarkdown } from './markdown';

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
  }
  return out;
}

async function readStored() {
  try {
    return await ghReadJson(PATH);
  } catch {
    return null; // never break the site because pages could not load
  }
}

export async function getStoredPages() {
  return (await readStored()) || {};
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
  const page = pages[key];
  const v = tokenValues(s, pages.contact);
  return {
    s,
    key,
    info: PAGE_INFO[key],
    title: fill(page.title, v),
    description: fill(page.description, v),
    html: renderMarkdown(fill(page.body, v)),
    updatedAt: page.updatedAt,
    contact: pages.contact,
  };
}

export async function pageMetadata(key) {
  const { s, title, description, info } = await loadPage(key);
  return pageMeta({
    s,
    title,
    description,
    path: info.path,
    image: s.defaultOgImage || ogImage(title),
  });
}

export const pageUrl = (key) => absoluteUrl(PAGE_INFO[key].path);

// ---------- validation (admin) ----------
const str = (v, n) => String(v ?? '').trim().slice(0, n);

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
    out[k] = page;
  }
  return out;
}

export async function savePages(clean) {
  await ghWrite(PATH, JSON.stringify(clean, null, 2), 'Update site pages');
  mem = { at: Date.now(), data: merge(clean) };
}
