const publicCache = [{ key: 'Cache-Control', value: 'public, s-maxage=60, stale-while-revalidate=60' }];

/** @type {import('next').NextConfig} */
module.exports = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/', headers: publicCache },
      { source: '/blog/:slug*', headers: publicCache },
      { source: '/tag/:tag*', headers: publicCache },
      // posts with their own URL, e.g. /worlds/my-post
      { source: '/:folder((?!admin|api|category|tag|images|_next)[^/]+)/:path+', headers: publicCache },
      { source: '/category/:slug*', headers: publicCache },
      { source: '/about', headers: publicCache },
      { source: '/contact', headers: publicCache },
      { source: '/privacy', headers: publicCache },
      { source: '/feed.xml', headers: publicCache },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/sitemap.xml', headers: publicCache },
      { source: '/news-sitemap.xml', headers: publicCache },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};
