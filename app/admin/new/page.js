import PostForm from '@/components/PostForm';
import { SITE_URL, todayString } from '@/lib/config';
import { loadCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';

export default async function NewPost() {
  const categories = await loadCategories({ fresh: true });
  return (
    <section>
      <h1>New post</h1>
      <PostForm today={todayString()} siteUrl={SITE_URL} categories={categories} />
    </section>
  );
}
