import CategoriesForm from '@/components/CategoriesForm';
import { getAllPosts } from '@/lib/posts';
import { loadCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';

export default async function AdminCategories() {
  const [cats, posts] = await Promise.all([loadCategories({ fresh: true }), getAllPosts({ includeDrafts: true }).catch(() => [])]);
  const counts = {};
  for (const p of posts) if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
  return (
    <section>
      <h1>Categories</h1>
      <p className="muted" style={{ marginTop: '-0.75rem' }}>
        Create the sections of your site. They appear in the menu, on the home page and in the post editor. Use the arrows to change their order.
      </p>
      <CategoriesForm initial={cats} counts={counts} />
    </section>
  );
}
