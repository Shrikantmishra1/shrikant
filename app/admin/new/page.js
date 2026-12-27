import PostForm from '@/components/PostForm';
import { SITE_URL, todayString } from '@/lib/config';
import { loadCategories } from '@/lib/categories';
import { getAllPosts } from '@/lib/posts';

export const dynamic = 'force-dynamic';

export default async function NewPost() {
  const categories = await loadCategories({ fresh: true });
  const linkPosts = await getAllPosts({ includeDrafts: true }).then((l) => l.map((p) => ({ slug: p.slug, title: p.title, folder: p.folder }))).catch(() => []);
  return (
    <section>
      <h1>New post</h1>
      <PostForm today={todayString()} siteUrl={SITE_URL} categories={categories} linkPosts={linkPosts} />
    </section>
  );
}
