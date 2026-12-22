import { getPages, PAGE_KEYS } from '@/lib/pages';
import { getAllPosts } from '@/lib/posts';
import { categoryPath, getCategories } from '@/lib/categories';
import { getSettings } from '@/lib/settings';
import { absoluteUrl, postPath, tagPath, topTags } from '@/lib/seo';

export const dynamic = 'force-dynamic';

// Only the 5 biggest tag pages go in the sitemap (the rest stay reachable through links)
const MAX_TAGS = 5;

export default async function sitemap() {
  const [posts, categories, settings, pages] = await Promise.all([getAllPosts(), getCategories(), getSettings(), getPages()]);
  const usedCats = new Set(posts.map((p) => p.category));
  // posts hidden from search, or whose canonical points to another site, do not belong in the sitemap
  const indexable = posts.filter((p) => !p.noindex && !(p.canonicalUrl && !p.canonicalUrl.startsWith(absoluteUrl('/'))));
  const newest = posts[0] ? new Date(posts[0].updatedAt || posts[0].date) : new Date();

  return [
    { url: absoluteUrl('/'), lastModified: newest, changeFrequency: 'daily', priority: 1 },
    ...(settings.showLiveSports ? [{ url: absoluteUrl('/sports'), changeFrequency: 'hourly', priority: 0.6 }] : []),
    ...[
      ...PAGE_KEYS.map((k) => ({ ...pages[k], slug: k })),
      ...pages.custom.filter((p) => !p.draft),
    ].filter((p) => !p.noindex).map((p) => ({
      url: absoluteUrl(`/${p.slug}`),
      lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
      changeFrequency: 'monthly',
      priority: 0.5,
    })),
    ...categories.filter((c) => usedCats.has(c.slug)).map((c) => ({
      url: absoluteUrl(categoryPath(c.slug)),
      lastModified: newest,
      changeFrequency: 'daily',
      priority: 0.7,
    })),
    ...indexable.map((p) => ({
      url: absoluteUrl(postPath(p.slug)),
      lastModified: new Date(p.updatedAt || p.date),
      changeFrequency: 'monthly',
      priority: 0.8,
    })),
    ...topTags(indexable, MAX_TAGS).map((t) => ({
      url: absoluteUrl(tagPath(t.name)),
      lastModified: newest,
      changeFrequency: 'weekly',
      priority: 0.4,
    })),
  ];
}
