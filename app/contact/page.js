import PageView from '@/components/PageView';
import { pageMetadata } from '@/lib/pages';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return pageMetadata('contact');
}

export default function Page() {
  return <PageView pageKey="contact" />;
}
