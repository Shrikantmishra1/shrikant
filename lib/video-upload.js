// Browser-only: uploads a video and takes its length and a thumbnail frame from the local file.
import { uploadImage } from './upload-client';

function inspect(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const src = URL.createObjectURL(file);
    let timer;
    const done = (info) => { clearTimeout(timer); URL.revokeObjectURL(src); resolve(info); };
    timer = setTimeout(() => done({ duration: '', frame: null }), 8000);
    video.muted = true;
    video.preload = 'auto';
    video.onerror = () => done({ duration: '', frame: null });
    video.onloadedmetadata = () => { video.currentTime = Math.min(1, video.duration / 2); };
    video.onseeked = () => {
      const t = Math.round(video.duration);
      const duration = Number.isFinite(t) ? `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` : '';
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = Math.round((1280 * video.videoHeight) / video.videoWidth) || 720;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((frame) => done({ duration, frame }), 'image/jpeg', 0.82);
    };
    video.src = src;
  });
}

const PIECE = 3 * 1024 * 1024;
const MAX_BYTES = 25 * 1024 * 1024; // videos live in the Git repo, so keep them small

async function send(body, type) {
  const res = await fetch('/api/video-upload', { method: 'POST', headers: { 'Content-Type': type }, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `error ${res.status}`);
  return data;
}

export async function uploadVideo(file, onProgress) {
  if (!['video/mp4', 'video/webm'].includes(file.type)) throw new Error('Choose an .mp4 or .webm video.');
  if (file.size > MAX_BYTES) throw new Error('Video is over 25 MB. Compress it (for example with HandBrake) and try again.');
  const { duration, frame } = await inspect(file);
  const name = file.name.toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'video';
  const shas = [];
  for (let at = 0; at < file.size; at += PIECE) {
    shas.push((await send(file.slice(at, at + PIECE), 'application/octet-stream')).sha);
    onProgress(Math.min(90, Math.round(((at + PIECE) / file.size) * 90)));
  }
  const { url } = await send(JSON.stringify({ shas, name, ext: file.type.split('/')[1] }), 'application/json');
  let image = '';
  if (frame) {
    try { image = await uploadImage(new File([frame], `${name}.jpg`, { type: 'image/jpeg' })); } catch {} // video still works without a thumbnail
  }
  return { url, duration, image };
}
