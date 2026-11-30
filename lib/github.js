// Tiny GitHub Contents API helper. Posts and settings are stored as JSON files in the repo.
const API = 'https://api.github.com';

export function githubConfig() {
  const token = process.env.GITHUB_TOKEN || '';
  const repo =
    process.env.GITHUB_REPO ||
    (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
      ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`
      : '');
  const branch = process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || 'main';
  return { token, repo, branch };
}

function need() {
  const c = githubConfig();
  if (!c.token || !c.repo) {
    throw new Error('GITHUB_TOKEN or GITHUB_REPO is missing in Vercel environment variables.');
  }
  return c;
}

const headers = (token, extra = {}) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  ...extra,
});

const enc = (path) => path.split('/').map(encodeURIComponent).join('/');

async function fail(res, what) {
  const d = await res.json().catch(() => ({}));
  const err = new Error(`GitHub ${what} failed (HTTP ${res.status}): ${d.message || 'unknown error'}`);
  err.status = res.status;
  return err;
}

// Returns { text, sha } or null when the file does not exist.
export async function ghRead(path) {
  const { token, repo, branch } = need();
  const url = `${API}/repos/${repo}/contents/${enc(path)}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, { headers: headers(token), cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw await fail(res, `read ${path}`);
  const d = await res.json();
  let text;
  if (d.content && d.encoding === 'base64') {
    text = Buffer.from(d.content, 'base64').toString('utf8');
  } else {
    // files above 1 MB come without inline content, ask for the raw body instead
    const raw = await fetch(url, { headers: headers(token, { Accept: 'application/vnd.github.raw+json' }), cache: 'no-store' });
    if (!raw.ok) throw await fail(raw, `read ${path}`);
    text = await raw.text();
  }
  return { text, sha: d.sha };
}

export async function ghReadJson(path) {
  const f = await ghRead(path);
  return f ? JSON.parse(f.text) : null;
}

// Creates or updates a file (one commit).
export async function ghWrite(path, text, message) {
  const { token, repo, branch } = need();
  for (let attempt = 0; attempt < 2; attempt++) {
    const existing = await ghRead(path);
    const res = await fetch(`${API}/repos/${repo}/contents/${enc(path)}`, {
      method: 'PUT',
      headers: headers(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        message,
        content: Buffer.from(text, 'utf8').toString('base64'),
        branch,
        ...(existing ? { sha: existing.sha } : {}),
      }),
    });
    if (res.ok) return;
    if ((res.status === 409 || res.status === 422) && attempt === 0) continue; // stale sha, retry once
    throw await fail(res, `save ${path}`);
  }
}

export async function ghDelete(path, message) {
  const { token, repo, branch } = need();
  const existing = await ghRead(path);
  if (!existing) return;
  const res = await fetch(`${API}/repos/${repo}/contents/${enc(path)}`, {
    method: 'DELETE',
    headers: headers(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ message, sha: existing.sha, branch }),
  });
  if (!res.ok) throw await fail(res, `delete ${path}`);
}

// File names inside a folder ([] when the folder does not exist yet).
export async function ghList(dir) {
  const { token, repo, branch } = need();
  const res = await fetch(`${API}/repos/${repo}/contents/${enc(dir)}?ref=${encodeURIComponent(branch)}`, {
    headers: headers(token),
    cache: 'no-store',
  });
  if (res.status === 404) return [];
  if (!res.ok) throw await fail(res, `list ${dir}`);
  const d = await res.json();
  return Array.isArray(d) ? d.filter((f) => f.type === 'file').map((f) => f.name) : [];
}
