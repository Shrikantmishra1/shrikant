import PageView from '@/components/PageView';
import { pageMetadata } from '@/lib/pages';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  return pageMetadata(params.slug);
}

export default function Page({ params }) {
  return <PageView pageKey={params.slug} />;
}
