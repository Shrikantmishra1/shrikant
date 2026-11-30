import { isAdmin } from '@/lib/auth-server';

export const dynamic = 'force-dynamic';

// Vercel functions accept ~4.5 MB bodies, so stay under that.
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function POST(req) {
  if (!(await isAdmin())) return fail('You are signed out. Sign in again.', 401);

  const token = process.env.GITHUB_TOKEN;
  const repo =
    process.env.GITHUB_REPO ||
    (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
      ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`
      : '');
  const branch = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || 'main';
  if (!token || !repo) {
    return fail('Image upload is not set up. Add GITHUB_TOKEN (and GITHUB_REPO) in Vercel environment variables.', 500);
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!file || typeof file === 'string') return fail('No image received.');

  const ext = TYPES[file.type];
  if (!ext) return fail('Only jpg, png, webp, gif or avif images are allowed.');
  if (file.size > MAX_BYTES) return fail('Image is too big (max 4 MB). Use a smaller image.');

  const base =
    String(form.get('name') || 'image')
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w\-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .toLowerCase() || 'image';
  const filename = `${Date.now().toString(36)}-${base}.${ext}`; // unique name => safe to cache forever
  const path = `public/images/${filename}`;

  const content = Buffer.from(await file.arrayBuffer()).toString('base64');
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message: `Add image ${filename}`, content, branch }),
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    return fail(`GitHub error (${res.status}): ${detail.message || 'could not save image'}`, 502);
  }
  return Response.json({ url: `/images/${filename}` });
}
