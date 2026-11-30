import { ghList, ghRead } from '@/lib/github';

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

  const store =
    has('GITHUB_TOKEN') && repo
      ? await run(async () => {
          const names = (await ghList('content/posts')).filter((n) => n.endsWith('.json'));
          const idx = await ghRead('content/index.json');
          const set = await ghRead('content/settings.json');
          const pg = await ghRead('content/pages.json');
          return `OK. ${names.length} post file(s) found. index.json: ${idx ? 'yes' : 'not yet (auto-created on first save)'}, settings.json: ${set ? 'yes' : 'not yet'}, pages.json: ${pg ? 'yes' : 'not yet (defaults used)'}`;
        })
      : { ok: false, note: 'GITHUB_TOKEN or GITHUB_REPO is missing. Posts and settings cannot be read or saved.' };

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
      : { ok: false, note: 'GITHUB_TOKEN or GITHUB_REPO is missing. Posts, settings and image upload will not work.' };

  const rows = [
    ['ADMIN_PASSWORD', has('ADMIN_PASSWORD') ? 'set' : 'MISSING'],
    ['SESSION_SECRET', has('SESSION_SECRET') ? 'set' : 'MISSING'],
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
      <h2>Posts and settings (saved in GitHub: content/)</h2>
      <p>{store.ok ? '✅' : '❌'} {store.note}</p>
      <h2>GitHub (token and repo access)</h2>
      <p>{github.ok ? '✅' : '❌'} {github.note}</p>
    </section>
  );
}
