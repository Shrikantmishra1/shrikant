// Browser-only helper used by the admin forms.
// Images are saved into the GitHub repo (public/images). Vercel redeploys after the commit,
// so for about a minute the live /images/... link is not ready. Until then we show the local copy.
const previews = new Map();
export const previewSrc = (url) => previews.get(url) || url;

const MAX_SIDE = 1600;

async function prepare(file, convert) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file; // gif/avif: upload as is
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (!convert && scale === 1 && file.size < 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const type = convert ? 'image/webp' : file.type;
    const blob = await new Promise((r) => canvas.toBlob(r, type, 0.82));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

// convert=true  -> post images: shrink + WebP (small repo, fast pages)
// convert=false -> logo/favicon: keep the original format
export async function uploadImage(file, { convert = true } = {}) {
  const body = await prepare(file, convert);
  const fd = new FormData();
  fd.append('file', new File([body], file.name, { type: body.type }));
  fd.append('name', file.name);
  const res = await fetch('/api/upload', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
  previews.set(data.url, URL.createObjectURL(body));
  return data.url;
}
