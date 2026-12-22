import PagesForm from '@/components/PagesForm';
import { defaults, getPages, getStoredPages, PAGE_KEYS } from '@/lib/pages';
import { getCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';

export default async function AdminPages() {
  await getStoredPages(); // fail loudly instead of editing (and then overwriting) with empty data
  const [current, categories] = await Promise.all([getPages(), getCategories()]);
  return (
    <section>
      <h1>Pages and menu</h1>
      <p className="muted" style={{ marginTop: '-0.75rem' }}>Add pages, videos, menu links and search settings. Changes can take up to a minute to show.</p>
      <PagesForm initial={current} defaults={defaults()} builtIn={PAGE_KEYS} categories={categories.map((c) => ({ label: c.name, href: `/category/${c.slug}` }))} />
    </section>
  );
}
