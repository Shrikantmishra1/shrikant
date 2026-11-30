import { list } from '@vercel/blob';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Status', robots: { index: false, follow: false } };

const has = (k) => Boolean(process.env[k]);

async function run(fn) {
  try {
    return { ok: true, note: await fn() };
  } catch (e) {
    return { ok: false, note: String(e?.message || e) };
  }
}

export default async function StatusPage() {
  const repo =
    process.env.GITHUB_REPO ||
    (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
      ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`
      : '');

  const blob = has('BLOB_READ_WRITE_TOKEN')
    ? await run(async () => {
        const res = await list({ prefix: 'posts/', limit: 100 });
        const idx = await list({ prefix: 'meta/', limit: 10 });
        return `OK. ${res.blobs.length} post file(s) found, meta files: ${idx.blobs.map((b) => b.pathname).join(', ') || 'none'}`;
      })
    : { ok: false, note: 'BLOB_READ_WRITE_TOKEN is missing. Posts and settings cannot be read or saved.' };

  const github =
    has('GITHUB_TOKEN') && repo
      ? await run(async () => {
          const r = await fetch(`https://api.github.com/repos/${repo}`, {
            headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
            cache: 'no-store',
          });
          if (!r.ok) throw new Error(`GitHub answered ${r.status}. Check the token and repo name (${repo}).`);
          const d = await r.json();
          return `OK. Repo ${d.full_name}, push access: ${d.permissions?.push ? 'yes' : 'no'}`;
        })
      : { ok: false, note: 'GITHUB_TOKEN or GITHUB_REPO is missing. Image upload will not work.' };

  const rows = [
    ['ADMIN_PASSWORD', has('ADMIN_PASSWORD') ? 'set' : 'MISSING'],
    ['SESSION_SECRET', has('SESSION_SECRET') ? 'set' : 'MISSING'],
    ['BLOB_READ_WRITE_TOKEN', has('BLOB_READ_WRITE_TOKEN') ? 'set' : 'MISSING'],
    ['GITHUB_TOKEN', has('GITHUB_TOKEN') ? 'set' : 'MISSING'],
    ['GITHUB_REPO', repo || 'MISSING'],
  ];

  return (
    <section>
      <h1>Status check</h1>
      <h2>Environment variables</h2>
      <ul>
        {rows.map(([k, v]) => (
          <li key={k}><code>{k}</code>: <strong>{v}</strong></li>
        ))}
      </ul>
      <h2>Blob storage (posts and settings)</h2>
      <p>{blob.ok ? '✅' : '❌'} {blob.note}</p>
      <h2>GitHub (image upload)</h2>
      <p>{github.ok ? '✅' : '❌'} {github.note}</p>
    </section>
  );
}
