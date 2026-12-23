import PostList from '@/components/PostList';
import { getAllPosts } from '@/lib/posts';
import { getCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Search', robots: { index: false } };

export default async function Search({ searchParams }) {
  const q = String((await searchParams)?.q || '').trim();
  const [all, categories] = await Promise.all([getAllPosts(), getCategories()]);
  const needle = q.toLowerCase();
  const found = needle
    ? all.filter((p) => [p.title, p.excerpt, ...(p.tags || [])].join(' ').toLowerCase().includes(needle))
    : [];
  return (
    <>
      <h1>{q ? `Results for “${q}”` : 'Search'}</h1>
      <form action="/search" role="search" className="search-big">
        <input type="search" name="q" defaultValue={q} aria-label="Search news" />
        <button type="submit">Search</button>
      </form>
      {q && !found.length && <p>No stories match. Try a shorter word.</p>}
      {found.length > 0 && <PostList posts={found} label="Search results" categories={categories} />}
    </>
  );
}
