import Link from 'next/link';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import VideoCards from '@/components/VideoCards';
import { getFeaturedVideos } from '@/lib/pages';
import PostList from '@/components/PostList';
import Pagination from '@/components/Pagination';
import { getAllPosts } from '@/lib/posts';
import { formatDate } from '@/lib/config';
import { getSettings } from '@/lib/settings';
import { categoryPath, getCategories } from '@/lib/categories';
import { blogLd, ogImage, pageMeta, pageNum, paginate, tagPath, topTags } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }) {
  const s = await getSettings();
  const page = pageNum(searchParams);
  return pageMeta({
    s,
    title: page > 1 ? `Page ${page}` : s.siteName,
    absolute: page === 1,
    description: s.description,
    path: page > 1 ? `/?page=${page}` : '/',
    image: s.defaultOgImage || ogImage(s.siteName),
  });
}

export default async function Home({ searchParams }) {
  const s = await getSettings();
  const [all, categories] = await Promise.all([getAllPosts(), getCategories()]);
  const page = pageNum(searchParams);
  const { items, totalPages } = paginate(all, page);
  if (page > 1 && !items.length) notFound();

  if (!all.length) {
    return (
      <section className="empty">
        <h1>{s.siteName}</h1>
        <p>No posts yet. Sign in to the <Link href="/admin">admin</Link> to write the first one.</p>
      </section>
    );
  }

  const front = page === 1;
  const lead = front ? items[0] : null;
  const side = front ? items.slice(1, 4) : [];
  const latest = front ? all.slice(4, 12) : [];
  const list = front ? [] : items;
  const sections = front
    ? categories.map((c) => ({ ...c, posts: all.filter((p) => p.category === c.slug).slice(0, 4) })).filter((c) => c.posts.length)
    : [];
  const names = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const tags = topTags(all);
  const videos = front ? await getFeaturedVideos() : [];

  const Story = ({ p, className = '', excerpt = false, image = true }) => (
    <Link href={`/blog/${p.slug}`} className={`story ${className}`}>
      {image && p.coverImage && <img src={p.coverImage} alt={p.coverAlt || ''} loading={className === 'lead' ? 'eager' : 'lazy'} />}
      {names[p.category] && <span className="kicker">{names[p.category]}</span>}
      {className === 'lead' ? <h2>{p.title}</h2> : <h3>{p.title}</h3>}
      {excerpt && p.excerpt && <p>{p.excerpt}</p>}
      <time dateTime={p.date}>{formatDate(p.date)}</time>
    </Link>
  );

  return (
    <div className="news">
      <h1 className="sr-only">{s.siteName}: {s.tagline}</h1>
      <JsonLd data={blogLd(items, s)} />

      {front && tags.length > 0 && (
        <nav className="trending" aria-label="Trending topics">
          <strong>Trending</strong>
          {tags.map((t) => <Link key={t.key} href={tagPath(t.name)}>{t.name}</Link>)}
        </nav>
      )}

      {lead && (
        <div className="front">
          <Story p={lead} className="lead" excerpt />
          <div className="side">{side.map((p) => <Story key={p.slug} p={p} />)}</div>
          {latest.length > 0 && (
            <section className="latest">
              <h2>Latest</h2>
              {latest.map((p) => <Story key={p.slug} p={p} image={false} />)}
            </section>
          )}
        </div>
      )}

      <VideoCards videos={videos} heading="Featured videos" />

      {sections.map((c) => (
        <section key={c.slug} className="band">
          <h2><Link href={categoryPath(c.slug)}>{c.name}</Link></h2>
          <div className="grid4">{c.posts.map((p) => <Story key={p.slug} p={p} />)}</div>
        </section>
      ))}

      {list.length > 0 && <PostList posts={list} label="Posts" categories={categories} />}
      <Pagination page={page} totalPages={totalPages} basePath="/" />
    </div>
  );
}
