import { SITE_URL, SITE_LANG, PAGE_SIZE } from './config';
import { plainText } from './markdown';
import { tagKey, truncate } from './text';

export const absoluteUrl = (path = '/') => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`);
export const postPath = (slug) => `/blog/${slug}`;
export const tagPath = (tag) => `/tag/${encodeURIComponent(tagKey(tag))}`;

// "Shrikant SBS - Latest News" -> "Shrikant SBS" (short brand for titles and schema)
export const brandName = (s) => String(s.siteName || '').split(/\s+[-–—|:]\s+/)[0].trim() || s.siteName;
export const titleHasBrand = (title, s) => String(title).toLowerCase().includes(brandName(s).toLowerCase());

export const postSeoTitle = (post) => post.seoTitle || post.title;
export const postDescription = (post) =>
  truncate(post.seoDescription || post.excerpt || plainText(post.content || ''), 160);

// Cover image if there is one, otherwise an auto-generated share card
export function ogImage(title, date, cover) {
  if (cover) return cover.startsWith('/') ? absoluteUrl(cover) : cover;
  const q = `title=${encodeURIComponent(title)}${date ? `&date=${encodeURIComponent(date)}` : ''}`;
  return absoluteUrl(`/api/og?${q}`);
}

export function pageMeta({ s, title, absolute = false, description, path, canonical, image, type = 'website', noindex = false, og = {} }) {
  const url = canonical || absoluteUrl(path);
  const plainTitle = title;
  // never add the brand twice ("... | Shrikant SBS | Shrikant SBS - Latest News")
  const useAbsolute = absolute || titleHasBrand(title, s);
  return {
    title: useAbsolute ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title: plainTitle,
      description,
      url,
      siteName: s.siteName,
      type,
      locale: SITE_LANG,
      images: image ? [{ url: image, width: 1200, height: 630 }] : undefined,
      ...og,
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: plainTitle,
      description,
      images: image ? [image] : undefined,
      site: s.twitterHandle || undefined,
      creator: s.twitterHandle || undefined,
    },
  };
}

export function paginate(items, page, size = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  return { items: items.slice((page - 1) * size, page * size), totalPages };
}

export function pageNum(searchParams) {
  const n = parseInt(searchParams?.page, 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function topTags(posts, limit = 12) {
  const map = new Map();
  for (const p of posts) {
    for (const t of p.tags || []) {
      const k = tagKey(t);
      const cur = map.get(k) || { key: k, name: t, count: 0 };
      cur.count++;
      map.set(k, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

// ---------- JSON-LD ----------
const sameAs = (s) => Object.values(s.social || {}).filter(Boolean);
const logoUrl = (s) => s.logoUrl || absoluteUrl('/icon');
const logoObject = (s) => ({ '@type': 'ImageObject', url: logoUrl(s) });

// Google wants full ISO 8601 dates with a time zone. Posts only store a day, so build one in the site's time zone (IST).
const TZ_OFFSET = '+05:30';
export const isoPublished = (post) =>
  post.createdAt && String(post.createdAt).slice(0, 10) === post.date ? post.createdAt : `${post.date}T00:00:00${TZ_OFFSET}`;
export const isoModified = (post) => {
  const pub = isoPublished(post);
  const mod = post.updatedAt || pub;
  return new Date(mod) < new Date(pub) ? pub : mod; // modified can never be before published
};

// The organisation behind a news and information site
export const publisherLd = (s) => ({
  '@type': 'NewsMediaOrganization',
  '@id': `${SITE_URL}/#organization`,
  name: brandName(s),
  alternateName: s.siteName !== brandName(s) ? s.siteName : undefined,
  url: SITE_URL,
  logo: logoObject(s),
  description: s.description,
  sameAs: sameAs(s).length ? sameAs(s) : undefined,
  publishingPrinciples: absoluteUrl('/about'),
  contactPoint: { '@type': 'ContactPoint', contactType: 'editorial', url: absoluteUrl('/contact') },
});

const authorLd = (s) => ({
  '@type': 'Person',
  name: s.authorName,
  url: absoluteUrl('/about'),
  sameAs: sameAs(s).length ? sameAs(s) : undefined,
});

export const websiteLd = (s) => ({
  '@context': 'https://schema.org',
  '@graph': [
    publisherLd(s),
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: brandName(s),
      alternateName: s.siteName !== brandName(s) ? s.siteName : undefined,
      url: SITE_URL,
      description: s.description,
      inLanguage: SITE_LANG,
      publisher: { '@id': `${SITE_URL}/#organization` },
      potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
  ],
});

// Home page: a list of the newest news articles (Google reads ItemList, so every item needs just a position and url)
export const blogLd = (posts, s) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: s.siteName,
  description: s.description,
  url: absoluteUrl('/'),
  inLanguage: SITE_LANG,
  isPartOf: { '@id': `${SITE_URL}/#website` },
  publisher: { '@id': `${SITE_URL}/#organization` },
  mainEntity: {
    '@type': 'ItemList',
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    numberOfItems: posts.length,
    itemListElement: posts.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: p.canonicalUrl || absoluteUrl(postPath(p.slug)),
      name: p.title,
    })),
  },
});

export const postLd = (post, { image, description, wordCount, s, category, videos = [] }) => {
  const url = post.canonicalUrl || absoluteUrl(postPath(post.slug));
  const published = isoPublished(post);
  const modified = isoModified(post);
  const seen = new Set();
  const videoList = videos.filter((v) => (seen.has(v.embed) ? false : seen.add(v.embed))); // same video twice = one VideoObject
  const article = {
    '@type': 'NewsArticle',
    '@id': `${url}#article`,
    headline: post.title.slice(0, 110),
    description,
    image: [image],
    datePublished: published,
    dateModified: modified,
    author: authorLd(s),
    publisher: { '@id': `${SITE_URL}/#organization` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    articleSection: category?.name || undefined,
    keywords: (post.tags || []).join(', ') || undefined,
    wordCount,
    inLanguage: SITE_LANG,
    isAccessibleForFree: true,
    thumbnailUrl: image,
    video: videoList.length ? videoList.map((_, i) => ({ '@id': `${url}#video-${i + 1}` })) : undefined,
  };
  const videoObjects = videoList.map((v, i) => ({
    '@type': 'VideoObject',
    '@id': `${url}#video-${i + 1}`,
    name: v.title || post.title,
    description: v.title ? `${v.title}: video in "${post.title}"` : description,
    thumbnailUrl: v.thumb || image,
    uploadDate: published,
    embedUrl: v.kind === 'file' ? undefined : v.embed,
    contentUrl: v.kind === 'file' ? v.embed : undefined,
  }));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      // the organisation is defined once, on every page, in the layout; the article points to it by @id
      article,
      ...videoObjects,
    ],
  };
};

export const breadcrumbLd = (crumbs) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: c.url,
  })),
});
