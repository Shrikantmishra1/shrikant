import RedirectsForm from '@/components/RedirectsForm';
import { loadRedirects } from '@/lib/redirects';

export const dynamic = 'force-dynamic';

export default async function AdminRedirects() {
  let list;
  try {
    list = await loadRedirects({ fresh: true });
  } catch (e) {
    return <p className="msg msg-error">Could not load redirects: {e.message}</p>;
  }
  return (
    <section>
      <h1>Redirects</h1>
      <p className="muted">Send an old link to a new one. Example: from /blog/old-post to /worlds/new-post.</p>
      <RedirectsForm initial={list} />
    </section>
  );
}
