import Link from 'next/link';
import { formatDate } from '@/lib/config';
import { postPath } from '@/lib/text';

export default function PostList({ posts, label = 'Posts', categories = [] }) {
  const names = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  return (
    <section aria-label={label} className="archive">
      {posts.map((p) => (
        <Link key={p.slug} href={postPath(p)} className="entry">
          <time className="date" dateTime={p.date}>
            {names[p.category] && <span className="cat-badge">{names[p.category]}</span>}
            {formatDate(p.date)}
          </time>
          <div className="entry-text">
            <h2>{p.title}</h2>
            {p.excerpt && <p>{p.excerpt}</p>}
          </div>
          {p.coverImage ? (
            <img className="entry-img" src={p.coverImage} alt={p.coverAlt || ''} loading="lazy" decoding="async" />
          ) : (
            <span />
          )}
        </Link>
      ))}
    </section>
  );
}
