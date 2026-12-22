import Link from 'next/link';
import { formatDate } from '@/lib/config';

export default function VideoCards({ videos, heading }) {
  if (!videos.length) return null;
  return (
    <section className="video-rail" aria-label={heading}>
      <h2>{heading}</h2>
      <ul>
        {videos.map((v) => (
          <li key={v.slug}>
            <Link href={`/${v.slug}`}>
              <span className="video-thumb">{v.thumb && <img src={v.thumb} alt="" loading="lazy" />}<span aria-hidden="true">▶</span></span>
              <strong>{v.title}</strong>
              {v.date && <time dateTime={v.date}>{formatDate(v.date)}</time>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
