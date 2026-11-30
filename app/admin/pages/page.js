import PagesForm from '@/components/PagesForm';
import { defaults, getPages, getStoredPages, PAGE_INFO, PAGE_KEYS } from '@/lib/pages';

export const dynamic = 'force-dynamic';

export default async function AdminPages() {
  const [stored, current] = await Promise.all([getStoredPages(), getPages()]);
  const d = defaults();
  const initial = {};
  for (const k of PAGE_KEYS) initial[k] = { ...current[k] };
  // blank stored fields show the default text so you can edit it
  return (
    <section>
      <h1>Pages</h1>
      <p className="muted" style={{ marginTop: '-0.75rem' }}>Edit your About, Contact and Privacy pages. Changes can take up to a minute to show.</p>
      <PagesForm initial={initial} defaults={d} info={PAGE_INFO} hasStored={Object.keys(stored).length > 0} />
    </section>
  );
}
