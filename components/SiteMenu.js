'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import LiveBadge from '@/components/LiveBadge';

// Header navigation: inline category links on wide screens + a hamburger that opens a slide-in drawer.
export default function SiteMenu({ siteName, tagline, logoUrl, categories = [], pages = [], socials = [], showLiveSports = true }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const btnRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => setMounted(true), []);

  const close = useCallback(() => {
    setOpen(false);
    btnRef.current?.focus();
  }, []);

  // close after navigating
  useEffect(() => setOpen(false), [pathname]);

  // lock page scroll, Esc to close, focus the close button
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  const active = (href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));
  const inline = categories.slice(0, showLiveSports ? 3 : 4); // keep the header on one line

  const drawer = (
    <div className={`drawer-root${open ? ' is-open' : ''}`} aria-hidden={!open}>
      <div className="drawer-scrim" onClick={close} />
      <aside className="drawer" id="site-drawer" role="dialog" aria-modal="true" aria-label="Site menu">
        <div className="drawer-head">
          <Link href="/" className="brand-wrap" onClick={() => setOpen(false)}>
            {logoUrl && <img className="brand-logo" src={logoUrl} alt="" />}
            <span className="brand">{siteName}</span>
          </Link>
          <button ref={closeRef} type="button" className="drawer-close" onClick={close} aria-label="Close menu">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
          </button>
        </div>
        {tagline && <p className="drawer-tagline">{tagline}</p>}

        <nav className="drawer-body" aria-label="Menu">
          <Link href="/" className={`drawer-link drawer-home${active('/') ? ' is-active' : ''}`}>
            <span className="drawer-ico" aria-hidden="true">⌂</span>
            <span className="drawer-name">Home</span>
          </Link>

          {showLiveSports && (
            <Link href="/sports" className={`drawer-link${active('/sports') ? ' is-active' : ''}`}>
              <span className="drawer-ico" aria-hidden="true">🏏</span>
              <span className="drawer-name">Live Scores</span>
              <LiveBadge />
            </Link>
          )}

          {categories.length > 0 && (
            <>
              <h2 className="drawer-title">Categories</h2>
              <ul className="drawer-list">
                {categories.map((c, i) => (
                  <li key={c.slug} style={{ '--i': i }}>
                    <Link href={`/category/${c.slug}`} className={`drawer-link${active(`/category/${c.slug}`) ? ' is-active' : ''}`}>
                      <span className="drawer-ico" aria-hidden="true">{c.name.trim().charAt(0).toUpperCase()}</span>
                      <span className="drawer-name">{c.name}</span>
                      {c.count > 0 && <span className="drawer-count">{c.count}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h2 className="drawer-title">More</h2>
          <ul className="drawer-list">
            {pages.map((p) => (
              <li key={`${p.href}-${p.label}`}>
                <Link href={p.href} className={`drawer-link drawer-link-quiet${active(p.href) ? ' is-active' : ''}`}>
                  <span className="drawer-name">{p.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="drawer-foot">
          {socials.map((s) => (
            <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer me">{s.label}</a>
          ))}
          <a href="/feed.xml">RSS</a>
        </div>
      </aside>
    </div>
  );

  return (
    <>
      {(inline.length > 0 || showLiveSports || pages.some((p) => p.header)) && (
      <nav className="nav-inline" aria-label="Categories">
        {inline.map((c) => (
          <Link key={c.slug} href={`/category/${c.slug}`} className={active(`/category/${c.slug}`) ? 'is-active' : ''}>{c.name}</Link>
        ))}
        {pages.filter((p) => p.header).map((p, i) => (
          <Link key={i} href={p.href} className={active(p.href) ? 'is-active' : ''}>{p.label}</Link>
        ))}
        {showLiveSports && (
          <Link href="/sports" className={`nav-sports${active('/sports') ? ' is-active' : ''}`}>Live Scores<LiveBadge /></Link>
        )}
      </nav>
      )}
      <button
        ref={btnRef}
        type="button"
        className="menu-btn"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="site-drawer"
      >
        <span className="menu-bars" aria-hidden="true"><i /><i /><i /></span>
      </button>
      {/* portal: the glass header would otherwise trap a fixed drawer inside it */}
      {mounted && createPortal(drawer, document.body)}
    </>
  );
}
