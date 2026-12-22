// Small, safe Markdown renderer: headings, bold/italic, links, images, lists, quotes, code, rules,
// TABLES and VIDEOS. All input is HTML-escaped first, so post content can never inject markup.
import { SITE_URL } from './config';

function esc(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const SITE_HOST = (() => { try { return new URL(SITE_URL).host.replace(/^www\./, ''); } catch { return ''; } })();

// A full link to this same site is treated as an internal link (same tab, passes SEO value, no new window)
function toInternal(url) {
  try {
    const u = new URL(url);
    if (SITE_HOST && u.host.replace(/^www\./, '') === SITE_HOST) return `${u.pathname}${u.search}${u.hash}` || '/';
  } catch {}
  return url;
}

function inline(s) {
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(((?:https?:\/\/|\/images\/)[^\s)]+)\)/g, '<img src="$2" alt="$1" loading="lazy" decoding="async">');
  s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:|tel:|\/(?!\/))[^\s)]*)\)/g, (m, text, url0) => {
    const url = toInternal(url0);
    return /^https?:/.test(url)
      ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
      : `<a href="${url}">${text}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  return s;
}

// ---------- videos ----------
// Write   @[Video title](https://youtu.be/VIDEO_ID)   on its own line.
// A plain YouTube / Vimeo link alone on a line also becomes a video.
const YT = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#][^\s]*)?$/;
const VIMEO = /^https?:\/\/(?:www\.)?vimeo\.com\/(?:video\/)?(\d{6,12})(?:[/?#][^\s]*)?$/;
const FILE = /^(?:https:\/\/|\/videos\/)[^\s"<>]+\.(?:mp4|webm|ogg)(?:\?[^\s"<>]*)?$/i;
const VIDEO_LINE = /^@\[([^\]]*)\]\(((?:https?:\/\/|\/videos\/)[^\s)]+)\)$/;

export function parseVideo(url) {
  let m;
  if ((m = url.match(YT))) {
    return { kind: 'youtube', id: m[1], embed: `https://www.youtube-nocookie.com/embed/${m[1]}`, thumb: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`, watch: `https://www.youtube.com/watch?v=${m[1]}` };
  }
  if ((m = url.match(VIMEO))) {
    return { kind: 'vimeo', id: m[1], embed: `https://player.vimeo.com/video/${m[1]}`, thumb: '', watch: `https://vimeo.com/${m[1]}` };
  }
  if (FILE.test(url)) return { kind: 'file', id: '', embed: url, thumb: '', watch: url };
  return null;
}

function videoLine(t) {
  const m = t.match(VIDEO_LINE);
  if (m) { const v = parseVideo(m[2]); return v ? { v, title: m[1].trim() } : null; }
  if (/^https?:\/\/\S+$/.test(t)) { const v = parseVideo(t); return v && v.kind !== 'file' ? { v, title: '' } : null; }
  return null;
}

// Every video written in a post (used for VideoObject schema)
export function extractVideos(md = '') {
  const out = [];
  for (const line of String(md).replace(/\r\n/g, '\n').split('\n')) {
    const r = videoLine(line.trim());
    if (r) out.push({ ...r.v, title: r.title });
  }
  return out;
}

function renderVideo({ v, title }, feed) {
  const label = esc(title || 'Video');
  if (feed) return `<p><a href="${esc(v.watch)}">Watch video: ${label}</a></p>`;
  const cap = title ? `<figcaption>${label}</figcaption>` : '';
  if (v.kind === 'file') {
    return `<figure class="video"><video controls preload="metadata" playsinline src="${esc(v.embed)}"></video>${cap}</figure>`;
  }
  return `<figure class="video"><div class="video-frame"><iframe src="${esc(v.embed)}" title="${label}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>${cap}</figure>`;
}

// ---------- tables ----------
// | Name | Price |
// | --- | ---: |
// | A | 10 |
const splitRow = (line) => {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim());
};
const SEP_CELL = /^:?-{2,}:?$/;
const isSepRow = (line) => /\|/.test(line) && splitRow(line).every((c) => SEP_CELL.test(c));
const isTableStart = (lines, i) => i + 1 < lines.length && /\|/.test(lines[i]) && isSepRow(lines[i + 1].trim()) && splitRow(lines[i]).length === splitRow(lines[i + 1]).length;

function renderTable(head, align, rows) {
  const cell = (tag, c, i) => `<${tag}${align[i] ? ` style="text-align:${align[i]}"` : ''}>${inline(c)}</${tag}>`;
  const th = head.map((c, i) => cell('th', c, i)).join('');
  const body = rows.map((r) => `<tr>${head.map((_, i) => cell('td', r[i] ?? '', i)).join('')}</tr>`).join('');
  return `<div class="table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
}

const BLOCK_START = /^(#{1,3}\s|>|[-*]\s|\d+\.\s|---+$|@\[)/;

export function renderMarkdown(src = '', { feed = false } = {}) {
  const lines = String(src).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const t = lines[i].trim();
    if (!t) { i++; continue; }

    const vid = videoLine(t);
    if (vid) { out.push(renderVideo(vid, feed)); i++; continue; }

    if (isTableStart(lines, i)) {
      const head = splitRow(lines[i]);
      const align = splitRow(lines[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : ''));
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && /\|/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
      out.push(renderTable(head, align, rows));
      continue;
    }

    const m = t.match(/^(#{1,3})\s+(.*)$/);
    if (m) {
      const level = m[1].length + 1; // the post title is the h1
      out.push(`<h${level}>${inline(m[2])}</h${level}>`);
      i++; continue;
    }
    if (/^---+$/.test(t)) { out.push('<hr>'); i++; continue; }

    if (/^>\s?/.test(t)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        buf.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
      continue;
    }
    if (/^[-*]\s+/.test(t)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      out.push('<ul>' + items.map((x) => `<li>${inline(x)}</li>`).join('') + '</ul>');
      continue;
    }
    if (/^\d+\.\s+/.test(t)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      out.push('<ol>' + items.map((x) => `<li>${inline(x)}</li>`).join('') + '</ol>');
      continue;
    }

    const buf = [];
    while (
      i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i].trim()) &&
      !isTableStart(lines, i) && !videoLine(lines[i].trim())
    ) {
      buf.push(lines[i].trim());
      i++;
    }
    if (!buf.length) { buf.push(t); i++; }
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

// Plain text version of Markdown (for meta descriptions and word counts)
export function plainText(md = '') {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n').filter((l) => {
    const t = l.trim();
    return !(VIDEO_LINE.test(t) || /^https?:\/\/\S+$/.test(t) || isSepRow(t));
  });
  return lines
    .join('\n')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+)/gm, '')
    .replace(/\\?\|/g, ' ')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
