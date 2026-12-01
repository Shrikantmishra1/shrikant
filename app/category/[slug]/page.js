import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import PostList from '@/components/PostList';
import Pagination from '@/components/Pagination';
import { getAllPosts } from '@/lib/posts';
import { getSettings } from '@/lib/settings';
import { categoryPath, findCategory, getCategories } from '@/lib/categories';
import { absoluteUrl, breadcrumbLd, ogImage, pageMeta, pageNum, paginate } from '@/lib/seo';

export const dynamic = 'force-dynamic';

async function load(slug) {
  const [categories, all] = await Promise.all([getCategories(), getAllPosts()]);
  const category = findCategory(categories, slug);
  const posts = category ? all.filter((p) => p.category === category.slug) : [];
  return { categories, category, posts };
}

export async function generateMetadata({ params, searchParams }) {
  const s = await getSettings();
  const { category, posts } = await load(params.slug);
  if (!category) return { title: 'Category not found' };
  const page = pageNum(searchParams);
  const base = categoryPath(category.slug);
  return pageMeta({
    s,
    title: `${category.name}${page > 1 ? `, page ${page}` : ''}`,
    description: category.description || `Latest ${category.name} stories on ${s.siteName}.`,
    path: page > 1 ? `${base}?page=${page}` : base,
    image: ogImage(`${category.name} on ${s.siteName}`),
    noindex: posts.length === 0,
  });
}

export default async function CategoryPage({ params, searchParams }) {
  const s = await getSettings();
  const { categories, category, posts } = await load(params.slug);
  if (!category) notFound();
  const page = pageNum(searchParams);
  const { items, totalPages } = paginate(posts, page);
  if (page > 1 && !items.length) notFound();
  const base = categoryPath(category.slug);

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: s.siteName, url: absoluteUrl('/') },
          { name: category.name, url: absoluteUrl(base) },
        ])}
      />
      <header className="tag-head cat-head">
        <p className="muted">Category</p>
        <h1 className="post-title">{category.name}</h1>
        {category.description && <p className="cat-desc">{category.description}</p>}
        <p className="muted">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</p>
      </header>

      {categories.length > 1 && (
        <nav className="cat-chips" aria-label="Categories">
          {categories.map((c) => (
            <a key={c.slug} className={`cat-chip${c.slug === category.slug ? ' is-active' : ''}`} href={categoryPath(c.slug)}>{c.name}</a>
          ))}
        </nav>
      )}

      {posts.length ? (
        <>
          <PostList posts={items} label={`${category.name} posts`} categories={categories} />
          <Pagination page={page} totalPages={totalPages} basePath={base} />
        </>
      ) : (
        <p className="muted">No posts in this category yet.</p>
      )}
    </>
  );
}
