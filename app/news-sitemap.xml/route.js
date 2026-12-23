import { getAllPosts } from '@/lib/posts';
import { SITE_LANG } from '@/lib/config';
import { getSettings } from '@/lib/settings';
import { absoluteUrl, brandName, isoPublished, postPath } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const x = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET() {
  const [posts, settings] = await Promise.all([getAllPosts(), getSettings()]);

  // Google News: only articles from the last 2 days, at most 1000
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  const lang = SITE_LANG.split('-')[0].toLowerCase();

  const urls = posts
    .filter((p) => !p.noindex && !(p.canonicalUrl && !p.canonicalUrl.startsWith(absoluteUrl('/'))))
    .filter((p) => new Date(isoPublished(p)).getTime() >= cutoff)
    .slice(0, 1000)
    .map(
      (p) => `<url>
<loc>${x(absoluteUrl(postPath(p.slug)))}</loc>
<news:news>
<news:publication>
<news:name>${x(brandName(settings))}</news:name>
<news:language>${x(lang)}</news:language>
</news:publication>
<news:publication_date>${x(isoPublished(p))}</news:publication_date>
<news:title>${x(p.title)}</news:title>
</news:news>
</url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;

  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
