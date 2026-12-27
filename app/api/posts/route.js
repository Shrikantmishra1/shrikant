import { isAdmin } from '@/lib/auth-server';
import { deletePost, describeError, getPost, savePost } from '@/lib/posts';
import { RESERVED_FOLDERS, SLUG_RE, cleanFolder, parseTags, slugify } from '@/lib/text';
import { todayString } from '@/lib/config';
import { loadCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';

const unauthorized = () => Response.json({ error: 'You are signed out. Sign in again.' }, { status: 401 });
const bad = (error, status = 400) => Response.json({ error }, { status });

export async function POST(req) {
  try {
    return await handlePost(req);
  } catch (e) {
    console.error('[api/posts] save failed:', e);
    return bad(describeError(e), 500);
  }
}

async function handlePost(req) {
  if (!(await isAdmin())) return unauthorized();
  const b = await req.json().catch(() => null);
  if (!b) return bad('Invalid request.');

  const title = String(b.title || '').trim();
  if (!title) return bad('Add a title.');

  const date = String(b.date || todayString());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad('Pick a valid date.');

  const coverImage = String(b.coverImage || '');
  if (coverImage && !/^(https:\/\/|\/images\/)/.test(coverImage)) return bad('Cover image must be an uploaded image or an https link.');

  let canonicalUrl = String(b.canonicalUrl || '').trim();
  if (canonicalUrl) {
    try {
      const u = new URL(canonicalUrl);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
      canonicalUrl = u.toString();
    } catch {
      return bad('Canonical URL must be a full link starting with https://');
    }
  }

  const category = String(b.category || '').trim();
  if (category) {
    const cats = await loadCategories({ fresh: true });
    if (!cats.some((c) => c.slug === category)) return bad('Pick a category from the list.');
  }

  const folder = cleanFolder(b.folder);
  if (RESERVED_FOLDERS.includes(folder.split('/')[0])) return bad(`The URL cannot start with /${folder.split('/')[0]}/.`);

  const isEdit = Boolean(b.isEdit);
  const slug = isEdit ? String(b.slug || '') : slugify(String(b.slug || '') || title) || `post-${date}`;
  if (!SLUG_RE.test(slug)) return bad('Link can only use letters, numbers and hyphens.');

  const existing = await getPost(slug, { includeDrafts: true });
  if (!isEdit && existing) return bad('A post with this link already exists. Change the link or title.', 409);
  if (isEdit && !existing) return bad('Post not found.', 404);

  const now = new Date().toISOString();
  await savePost({
    slug,
    folder,
    title,
    date,
    excerpt: String(b.excerpt || '').trim().slice(0, 300),
    content: String(b.content || ''),
    titleHi: String(b.titleHi || '').trim(),
    excerptHi: String(b.excerptHi || '').trim().slice(0, 300),
    contentHi: String(b.contentHi || '').trim(),
    coverImage,
    coverAlt: String(b.coverAlt || '').trim().slice(0, 125),
    seoTitle: String(b.seoTitle || '').trim().slice(0, 120),
    seoDescription: String(b.seoDescription || '').trim().slice(0, 200),
    category,
    tags: parseTags(b.tags),
    canonicalUrl,
    noindex: Boolean(b.noindex),
    published: Boolean(b.published),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  });
  return Response.json({ ok: true, slug });
}

export async function DELETE(req) {
  if (!(await isAdmin())) return unauthorized();
  const slug = new URL(req.url).searchParams.get('slug') || '';
  if (!SLUG_RE.test(slug)) return bad('Invalid post.');
  try {
    await deletePost(slug);
    return Response.json({ ok: true });
  } catch (e) {
    console.error('[api/posts] delete failed:', e);
    return bad(describeError(e), 500);
  }
}
