import JsonLd from '@/components/JsonLd';
import LiveScores from '@/components/LiveScores';
import PostList from '@/components/PostList';
import { getAllPosts } from '@/lib/posts';
import { getCategories } from '@/lib/categories';
import { getSettings } from '@/lib/settings';
import { getScores, SPORTS } from '@/lib/sports';
import { absoluteUrl, breadcrumbLd, ogImage, pageMeta } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const s = await getSettings();
  return pageMeta({
    s,
    title: 'Live Sports Scores',
    description: `Live cricket, football and basketball scores, results and fixtures on ${s.siteName}.`,
    path: '/sports',
    image: ogImage(`Live Sports Scores | ${s.siteName}`),
  });
}

export default async function SportsPage({ searchParams }) {
  const s = await getSettings();
  const sport = SPORTS.some((x) => x.id === searchParams?.sport) ? searchParams.sport : SPORTS[0].id;
  const [initialData, categories, posts] = await Promise.all([getScores(sport), getCategories(), getAllPosts()]);
  // blog posts filed under a category with the slug "sports" (create it in Admin → Categories)
  const stories = posts.filter((p) => p.category === 'sports').slice(0, 10);

  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: s.siteName, url: absoluteUrl('/') }, { name: 'Sports', url: absoluteUrl('/sports') }])} />
      <header className="tag-head cat-head">
        <p className="muted">Sports</p>
        <h1 className="post-title">Live Scores</h1>
        <p className="cat-desc">Live cricket, football and basketball. Scores refresh automatically.</p>
      </header>

      <LiveScores sports={SPORTS} initialSport={sport} initialData={initialData} />

      {stories.length > 0 && (
        <section className="sc-stories">
          <h2 className="sc-h2">Sports stories</h2>
          <PostList posts={stories} label="Sports stories" categories={categories} />
        </section>
      )}
    </>
  );
}
