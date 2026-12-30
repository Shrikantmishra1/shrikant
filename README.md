# Daily blog (Next.js + GitHub storage) with full SEO

A daily blog with a password-protected admin. Write posts, upload cover and inline images,
save drafts, schedule posts for a future date, edit and delete. No database needed:
posts and settings are saved as JSON files in this Git repo (`content/`) through the GitHub API, and images in `public/images/`.

## Deploy

1. Push this folder to a GitHub repo and import it into Vercel.
2. No Vercel Storage / Blob is needed.
3. **Settings → Environment Variables**, add at least:
   - `ADMIN_PASSWORD`, `SESSION_SECRET`
   - `NEXT_PUBLIC_SITE_URL` (your final domain, e.g. `https://myblog.com`)
   - `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_SITE_DESCRIPTION`, `NEXT_PUBLIC_AUTHOR_NAME`
   (see `.env.example` for all options)
4. **Posts, settings and images (saved in Git):** add these env vars too
   - `GITHUB_TOKEN`: GitHub → Settings → Developer settings → Fine-grained tokens → only this repo → *Contents: Read and write*
   - `GITHUB_REPO` (optional): `username/repo`. If empty, Vercel's own git variables are used.
   - `GITHUB_BRANCH` (optional): defaults to the deployed branch (usually `main`).
5. **Redeploy**, then open `/admin`.

## Run locally

```bash
npm install
npx vercel link
npx vercel env pull .env.local
npm run dev
```

## Site settings (Admin → Settings)

Change these without redeploying. They are saved in Git (`content/settings.json`) and the environment variables stay as fallbacks.
- **General:** site title, tagline, description, author, X handle
- **Look:** accent colour, light/dark/auto theme, logo, favicon, default share image
- **Social:** profile links shown in the footer and sent to Google
- **Google & SEO:** guided Google Search Console setup (paste the tag, check it is live, copy the sitemap link), Bing code, Google Analytics ID, quick tests

Changes can take up to about a minute to show publicly.

## Categories (Admin → Categories)

Create, rename, reorder and delete categories (Politics, Latest News and Tech News come ready-made). Each post picks one category in the editor. Categories show in the header, in the hamburger menu (with post counts), as chips on the home page, and get their own page at `/category/<name>` (also in the sitemap). Saved in Git (`content/categories.json`). Deleting a category does not delete its posts.

## Pages (Admin → Pages)

`/about`, `/contact` and `/privacy` are ready-made and editable without redeploying. Edit the title, Google description and text (simple Markdown), and for Contact add email, phone, address and hours. With an email set, the contact page also shows a message form that opens the visitor's email app. Pages are saved in Git (`content/pages.json`), appear in the menu, footer and sitemap, and use words like `{{siteName}}` that fill in automatically. Optional env var: `NEXT_PUBLIC_CONTACT_EMAIL` as the default email.

## SEO features

**Per post (Admin → New post → "Search and sharing")**
- SEO title and meta description with character counters and a live Google-style preview
- Falls back to post title, summary, then the first words of the post
- Cover image alt text, tags, canonical URL override, and a "hide from search engines" switch
- SEO checklist (title/description length, cover, alt text, tags, 300+ words)

**Automatic on the site**
- Canonical URL, Open Graph and Twitter Card tags on every page
- Auto-generated 1200×630 share image (`/api/og`) for posts with no cover image
- JSON-LD structured data: `WebSite`, `Blog`, `BlogPosting`, `BreadcrumbList`
- `sitemap.xml` (home, posts, tag pages, with last-modified dates) and `robots.txt`
- RSS feed at `/feed.xml`, advertised in the page head for feed readers
- Tag pages at `/tag/<tag>`, related posts, previous/next links, breadcrumbs (internal linking)
- Paginated home and tag pages (10 per page) with correct canonicals
- Reading time, byline and "Updated" date on posts
- One `h1` per page, semantic HTML, `lang` attribute, favicon, theme colour
- Fast pages: a post index (one fetch for all lists), CDN caching (`s-maxage=60`), prioritised cover image
- Optional: Google Search Console / Bing verification tags and Google Analytics 4 via env vars

## After you go live (5 minutes)

1. Set `NEXT_PUBLIC_SITE_URL` to your real domain and redeploy.
2. **Google Search Console**: add your site, verify (use `GOOGLE_SITE_VERIFICATION`), then submit `https://yourdomain/sitemap.xml`.
3. **Bing Webmaster Tools**: import from Search Console or add the site and sitemap.
4. Test a post at https://search.google.com/test/rich-results and share a link in WhatsApp/LinkedIn to see the preview card.

## Notes

- Images (jpg/png/webp/gif/avif) are shrunk in the browser (max 1600px, WebP) and committed to `public/images/` through the GitHub API. Max 4 MB per image.
- After an upload Vercel redeploys (about 1 minute). The admin shows a local preview meanwhile; the public link works after the deploy finishes.
- You can also add images by hand: put the file in `public/images/` and use `/images/yourfile.jpg` as the cover link or `![alt](/images/yourfile.jpg)` in a post.
- Posts are saved in `content/posts/<slug>.json`. Commits that only touch `content/` do not trigger a redeploy (see `vercel.json`), because posts are read live through the GitHub API.
- Changes can take up to about a minute to show on the public site (CDN cache).
- The generated share image and favicon use a Latin-only font. Posts with a cover image are unaffected.
- Deleting a post does not delete its images from `public/images/` (delete them in Git if you want).
- If posts ever look out of sync, delete `content/index.json` in the repo. It is rebuilt automatically.

## Writing posts: tables, videos and internal links

The post editor has **Table**, **Video** and **Internal link** buttons. You can also type them:

```
| Party | Seats | Share |
| :---- | ----: | :---: |
| A     | 120   | 40%   |

@[Video title](https://youtu.be/VIDEO_ID)
@[Clip title](https://example.com/clip.mp4)

Read our [FCRA bill explainer](/blog/fcra-amendment-bill-2026-explained).
```

- Tables scroll sideways on phones. `:---` left, `---:` right, `:---:` centre.
- Videos: YouTube, Vimeo, or a direct https `.mp4/.webm` link. A YouTube link alone on a line also embeds. Videos get `VideoObject` schema automatically.
- Internal links: use `/blog/slug`. A full `https://your-site/blog/slug` link is converted to an internal link (same tab).

## SEO notes

- Site is described as a news and information site: `NewsMediaOrganization`, `WebSite`, `NewsArticle` (+ `VideoObject`), `BreadcrumbList`, home `CollectionPage` + `ItemList`.
- Sitemap lists at most 5 tag pages (`MAX_TAGS` in `app/sitemap.js`).
- Titles use the short brand ("Shrikant SBS") and never repeat it...
