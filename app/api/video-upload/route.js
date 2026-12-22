import { isAdmin } from '@/lib/auth-server';
import { githubConfig } from '@/lib/github';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Vercel limits each request to about 4.5 MB, so the browser sends the video in pieces.
// Each piece is parked as a Git blob; the last call joins them and commits one file.
const MAX_PIECES = 9; // 9 x 3 MB

async function gh(path, body, method = body ? 'POST' : 'GET') {
  const { token, repo } = githubConfig();
  if (!token || !repo) throw new Error('GITHUB_TOKEN or GITHUB_REPO is missing.');
  const res = await fetch(`https://api.github.com/repos/${repo}/git/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${data.message || 'request failed'}`);
  return data;
}

const createBlob = (buf) => gh('blobs', { content: buf.toString('base64'), encoding: 'base64' });

export async function POST(req) {
  if (!(await isAdmin())) return Response.json({ error: 'You are signed out.' }, { status: 401 });
  try {
    if (req.headers.get('content-type')?.includes('application/octet-stream')) {
      const { sha } = await createBlob(Buffer.from(await req.arrayBuffer()));
      return Response.json({ sha });
    }
    const { shas, name, ext } = await req.json();
    if (!Array.isArray(shas) || !shas.length || shas.length > MAX_PIECES || !shas.every((x) => /^[0-9a-f]{40}$/.test(x)) || !['mp4', 'webm'].includes(ext)) {
      throw new Error('Invalid upload.');
    }
    const pieces = [];
    for (const sha of shas) pieces.push(Buffer.from((await gh(`blobs/${sha}`)).content, 'base64'));
    const file = await createBlob(Buffer.concat(pieces));

    const safe = String(name).replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'video';
    const filename = `${Date.now().toString(36)}-${safe}.${ext}`;
    const { branch: b } = githubConfig();
    const branch = b.split('/').map(encodeURIComponent).join('/');
    for (let attempt = 0; ; attempt++) {
      const head = (await gh(`ref/heads/${branch}`)).object.sha;
      const base = (await gh(`commits/${head}`)).tree.sha;
      const tree = await gh('trees', { base_tree: base, tree: [{ path: `public/videos/${filename}`, mode: '100644', type: 'blob', sha: file.sha }] });
      const commit = await gh('commits', { message: `Add video ${filename}`, tree: tree.sha, parents: [head] });
      try {
        await gh(`refs/heads/${branch}`, { sha: commit.sha }, 'PATCH');
        break;
      } catch (e) {
        if (attempt) throw e; // someone else committed in between: retry once
      }
    }
    return Response.json({ url: `/videos/${filename}` });
  } catch (e) {
    return Response.json({ error: e.message || 'Upload failed.' }, { status: 400 });
  }
}
