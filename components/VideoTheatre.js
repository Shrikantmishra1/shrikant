import Link from 'next/link';

export default function VideoTheatre({ html, series, videos, current }) {
  return (
    <section className="theatre" aria-label={series}>
      <div className="theatre-player" dangerouslySetInnerHTML={{ __html: html }} />
      <aside className="theatre-side">
        <div className="theatre-head"><h2>{series}</h2><span>{videos.length} {videos.length === 1 ? 'video' : 'videos'}</span></div>
        <ul>
          {videos.map((v) => (
            <li key={v.slug}>
              <Link href={`/${v.slug}`} aria-current={v.slug === current ? 'page' : undefined}>
                <span className="theatre-thumb">
                  {v.thumb && <img src={v.thumb} alt="" loading="lazy" />}
                  <span>▶ {v.duration}</span>
                </span>
                <strong>{v.title}</strong>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  );
}
