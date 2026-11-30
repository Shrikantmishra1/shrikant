import { isAdmin } from '@/lib/auth-server';
import { cleanPages, getStoredPages, savePages } from '@/lib/pages';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: 'You are signed out. Sign in again.' }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b) return Response.json({ error: 'Invalid request.' }, { status: 400 });
  try {
    const previous = await getStoredPages();
    const clean = cleanPages(b, previous);
    await savePages(clean);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e.message || 'Could not save.' }, { status: 400 });
  }
}
