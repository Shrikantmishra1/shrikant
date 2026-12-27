import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import { getAllPosts, getPost } from '@/lib/posts';
import { formatDate } from '@/lib/config';
import { getSettings } from '@/lib/settings';
import { categoryPath, findCategory, getCategories } from '@/lib/categories';
import { extractVideos, plainText, renderMarkdown } from '@/lib/markdown';
import { countWords, readingMinutes, tagKey } from '@/lib/text';
import {
  absoluteUrl, breadcrumbLd, isoModified, isoPublished, ogImage, pageMeta, postDescription, postLd, postPath, postSeoTitle, tagPath,
} from '@/lib/seo';

const hasHindi = (p) => Boolean(p.titleHi && p.contentHi);

// Swap in the Hindi text when ?lang=hi and this post has a translation
const translate = (p) => ({
  ...p,
  title: p.titleHi,
  content: p.contentHi,
  excerpt: p.excerptHi || '',
  seoTitle: '',
  seoDescription: p.excerptHi || '',
});

export async function postMetadata(slug, lang) {
  const s = await getSettings();
  const original = await getPost(slug);
  if (!original) return { title: 'Post not found' };
  const hi = lang === 'hi' && hasHindi(original);
  const post = hi ? translate(original) : original;
  const enUrl = absoluteUrl(postPath(post));
  const hiUrl = `${enUrl}?lang=hi`;
  const meta = pageMeta({
    s,
    title: postSeoTitle(post),
    description: postDescription(post),
    path: postPath(post),
    canonical: post.canonicalUrl || (hi ? hiUrl : undefined),
    image: ogImage(post.title, post.date, post.coverImage),
    type: 'article',
    noindex: post.noindex,
    og: {
      publishedTime: isoPublished(post),
      modifiedTime: isoModified(post),
      authors: [s.authorName],
      section: findCategory(await getCategories(), post.category)?.name,
      tags: post.tags?.length ? post.tags : undefined,
    },
  });
  if (hasHindi(original) && !post.canonicalUrl) meta.alternates.languages = { en: enUrl, hi: hiUrl, 'x-default': enUrl };
  if (hi) meta.openGraph.locale = 'hi_IN';
  return meta;
}

export default async function PostView({ parts, lang }) {
  const s = await getSettings();
  const original = await getPost(parts[parts.length - 1]);
  if (!original) notFound();
  // wrong or old address: send readers and Google to the right address
  if (`/${parts.join('/')}` !== postPath(original)) permanentRedirect(`${postPath(original)}${lang === 'hi' ? '?lang=hi' : ''}`);
  const hi = lang === 'hi' && hasHindi(original);
  const post = hi ? translate(original) : original;

  const [all, categories] = await Promise.all([getAllPosts(), getCategories()]);
  const category = findCategory(categories, post.category);
  const idx = all.findIndex((p) => p.slug === post.slug);
  const newer = idx > 0 ? all[idx - 1] : null;
  const older = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;

  const keys = new Set((post.tags || []).map(tagKey));
  const related = all
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({ p, score: (p.tags || []).filter((t) => keys.has(tagKey(t))).length + (category && p.category === category.slug ? 1 : 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.p.date.localeCompare(a.p.date))
    .slice(0, 4)
    .map((x) => x.p);
  // never leave a post without internal links: top up with the newest other posts
  if (related.length < 4) {
    for (const p of all) {
      if (related.length >= 4) break;
      if (p.slug !== post.slug && !related.some((r) => r.slug === p.slug)) related.push(p);
    }
  }
  const videos = extractVideos(post.content);

  const words = countWords(plainText(post.content));
  const mins = readingMinutes(words);
  const updatedDay = (post.updatedAt || '').slice(0, 10);
  const url = `${absoluteUrl(postPath(post))}${hi ? '?lang=hi' : ''}`;
  const ld = postLd(hi && !post.canonicalUrl ? { ...post, canonicalUrl: url } : post, {
    image: ogImage(post.title, post.date, post.coverImage),
    description: postDescription(post),
    wordCount: words,
    s,
    category,
    videos,
  });
  if (hi) ld['@graph'][0].inLanguage = 'hi';

  return (
    <article className="post">
      <JsonLd data={ld} />
      <JsonLd
        data={breadcrumbLd([
          { name: s.siteName, url: absoluteUrl('/') },
          ...(category ? [{ name: category.name, url: absoluteUrl(categoryPath(category.slug)) }] : []),
          { name: post.title, url },
        ])}
      />

      <nav aria-label="Breadcrumb" className="crumbs">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        {category && (
          <>
            <Link href={categoryPath(category.slug)}>{category.name}</Link>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span aria-current="page">{post.title}</span>
      </nav>

      <time className="date" dateTime={post.date}>
        {category && <Link href={categoryPath(category.slug)} className="cat-badge">{category.name}</Link>}
        {formatDate(post.date)}
      </time>
      {hasHindi(original) && (
        <nav aria-label="Language" style={{ display: 'flex', gap: '0.4rem', margin: '0.5rem 0' }}>
          <Link href={postPath(post)} className={`btn btn-small${hi ? ' btn-ghost' : ''}`} aria-current={hi ? undefined : 'true'}>EN</Link>
          <Link href={`${postPath(post)}?lang=hi`} className={`btn btn-small${hi ? '' : ' btn-ghost'}`} aria-current={hi ? 'true' : undefined}>हिंदी</Link>
        </nav>
      )}
      <h1 className="post-title" lang={hi ? 'hi' : undefined}>{post.title}</h1>
      <p className="byline">
        By {s.authorName}. {mins} min read.
        {updatedDay && updatedDay > post.date ? ` Updated ${formatDate(updatedDay)}.` : ''}
      </p>

      {post.coverImage && (
        <img className="post-cover" src={post.coverImage} alt={post.coverAlt || ''} fetchpriority="high" decoding="async" />
      )}

      <div className="prose" lang={hi ? 'hi' : undefined} dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content) }} />

      {post.tags?.length > 0 && (
        <p className="tags">
          {post.tags.map((t) => (
            <Link key={t} className="tag-pill" href={tagPath(t)}>{t}</Link>
          ))}
        </p>
      )}

      {category && (
        <p className="more-in-cat">
          More <Link href={categoryPath(category.slug)}>{category.name}</Link> stories on {s.siteName}
        </p>
      )}

      {(newer || older) && (
        <nav className="postnav" aria-label="More posts">
          {older ? (
            <Link href={postPath(older)} rel="prev">
              <small>Previous post</small>
              <span>{older.title}</span>
            </Link>
          ) : <span />}
          {newer ? (
            <Link href={postPath(newer)} rel="next" className="postnav-next">
              <small>Next post</small>
              <span>{newer.title}</span>
            </Link>
          ) : <span />}
        </nav>
      )}

      {related.length > 0 && (
        <aside className="related" aria-label="Related posts">
          <h2>Also read</h2>
          <ul className="related-list">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={postPath(p)}>{p.title}</Link>
                <span className="muted">{formatDate(p.date)}</span>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}
