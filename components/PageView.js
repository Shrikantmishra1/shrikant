import Link from 'next/link';
import { notFound } from 'next/navigation';
import VideoCards from '@/components/VideoCards';
import JsonLd from '@/components/JsonLd';
import ContactForm from '@/components/ContactForm';
import { loadPage } from '@/lib/pages';
import { absoluteUrl, breadcrumbLd } from '@/lib/seo';
import { formatDate, SITE_LANG, SITE_URL } from '@/lib/config';

const SOCIAL_LABELS = { twitter: 'X', facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', linkedin: 'LinkedIn', github: 'GitHub' };

export default async function PageView({ pageKey }) {
  const page = await loadPage(pageKey);
  if (!page) notFound();
  const { s, info, title, description, html, updatedAt, contact, videos, videoHtml, moreVideos, image } = page;
  const url = absoluteUrl(info.path);
  const socials = Object.entries(s.social).filter(([, v]) => v);
  const isContact = pageKey === 'contact';
  const items = isContact
    ? [
        contact.email && ['Email', <a key="e" href={`mailto:${contact.email}`}>{contact.email}</a>],
        contact.phone && ['Phone', <a key="p" href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a>],
        contact.address && ['Address', <span key="a" className="pre-line">{contact.address}</span>],
        contact.hours && ['Hours', <span key="h">{contact.hours}</span>],
      ].filter(Boolean)
    : [];

  const ld = {
    '@context': 'https://schema.org',
    '@type': info.schema,
    name: title,
    description,
    url,
    inLanguage: SITE_LANG,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    publisher: { '@id': `${SITE_URL}/#organization` },
    about: pageKey === 'about' ? { '@id': `${SITE_URL}/#organization` } : undefined,
    dateModified: updatedAt || undefined,
  };

  return (
    <article className="post static-page">
      <JsonLd data={ld} />
      <JsonLd data={breadcrumbLd([{ name: s.siteName, url: absoluteUrl('/') }, { name: title, url }])} />

      {videos.map((v) => ({ ...v, thumb: v.thumb || (image && absoluteUrl(image)) })).filter((v) => v.thumb).map((v) => (
        <JsonLd key={v.embed} data={{ '@context': 'https://schema.org', '@type': 'VideoObject', name: v.title || title, description: description || title, thumbnailUrl: v.thumb, embedUrl: v.kind === 'file' ? undefined : v.embed, contentUrl: v.kind === 'file' ? absoluteUrl(v.embed) : undefined, uploadDate: updatedAt || undefined }} />
      ))}

      <nav aria-label="Breadcrumb" className="crumbs">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{title}</span>
      </nav>

      {videoHtml && <div className="video-stage" dangerouslySetInnerHTML={{ __html: videoHtml }} />}

      <h1 className="post-title">{title}</h1>
      {updatedAt && <p className="byline">Last updated {formatDate(updatedAt)}</p>}

      <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />

      {isContact && (
        <>
          {(items.length > 0 || socials.length > 0) && (
            <section className="info-grid" aria-label="Contact details">
              {items.map(([label, value]) => (
                <div className="info-card" key={label}>
                  <small>{label}</small>
                  <div>{value}</div>
                </div>
              ))}
              {socials.length > 0 && (
                <div className="info-card">
                  <small>Follow us</small>
                  <div className="info-links">
                    {socials.map(([k, link]) => (
                      <a key={k} href={link} target="_blank" rel="noopener noreferrer me">{SOCIAL_LABELS[k]}</a>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
          {contact.email ? (
            <ContactForm email={contact.email} siteName={s.siteName} />
          ) : (
            items.length === 0 && socials.length === 0 && (
              <p className="msg-note">Contact details will be added soon.</p>
            )
          )}
        </>
      )}

      <VideoCards videos={moreVideos} heading="More videos" />

      {pageKey === 'about' && (
        <div className="actions cta-row">
          <Link className="btn" href="/">Read latest posts</Link>
          <Link className="btn btn-ghost" href="/contact">Contact us</Link>
        </div>
      )}
    </article>
  );
}
