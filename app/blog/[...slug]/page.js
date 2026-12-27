import PostView, { postMetadata } from '@/components/PostView';
import { applyRedirect } from '@/lib/redirects';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params, searchParams }) {
  return postMetadata(params.slug[params.slug.length - 1], searchParams?.lang);
}

export default async function Page({ params, searchParams }) {
  const parts = ['blog', ...params.slug];
  await applyRedirect(parts);
  return <PostView parts={parts} lang={searchParams?.lang} />;
}
