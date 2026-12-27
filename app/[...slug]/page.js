import PageView from '@/components/PageView';
import PostView, { postMetadata } from '@/components/PostView';
import { pageMetadata } from '@/lib/pages';
import { applyRedirect } from '@/lib/redirects';

export const dynamic = 'force-dynamic';

// One part (/faq) is a site page. Two or more (/worlds/my-post) is a post with its own URL.
export async function generateMetadata({ params, searchParams }) {
  const parts = params.slug;
  return parts.length === 1 ? pageMetadata(parts[0]) : postMetadata(parts[parts.length - 1], searchParams?.lang);
}

export default async function Page({ params, searchParams }) {
  const parts = params.slug;
  await applyRedirect(parts);
  return parts.length === 1 ? <PageView pageKey={parts[0]} /> : <PostView parts={parts} lang={searchParams?.lang} />;
}
