import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function manifest() {
  const s = await getSettings();
  return {
    name: s.siteName,
    short_name: 'Shrikant SBS',
    description: s.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: s.accentColor || '#0d6e73',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
