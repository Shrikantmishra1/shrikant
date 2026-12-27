import { notFound } from 'next/navigation';
import PostForm from '@/components/PostForm';
import Link from 'next/link';
import { describeError, getAllPosts, getPost } from '@/lib/posts';
import { SITE_URL, todayString } from '@/lib/config';
import { loadCategories } from '@/lib/categories';

export const dynamic = 'force-dynamic';

export default async function EditPost({ params }) {
  let post;
  try {
    post = await getPost(params.slug, { includeDrafts: true });
  } catch (e) {
    return (
      <section>
        <h1>Edit post</h1>
        <p className="msg msg-error" role="alert">
          Post could not be loaded. {describeError(e)} <Link href="/admin/status">Open status check</Link>
        </p>
      </section>
    );
  }
  if (!post) notFound();
  const categories = await loadCategories({ fresh: true });
  const linkPosts = await getAllPosts({ includeDrafts: true }).then((l) => l.map((p) => ({ slug: p.slug, title: p.title, folder: p.folder }))).catch(() => []);
  return (
    <section>
      <h1>Edit post</h1>
      <PostForm initial={post} isEdit today={todayString()} siteUrl={SITE_URL} categories={categories} linkPosts={linkPosts} />
    </section>
  );
}
