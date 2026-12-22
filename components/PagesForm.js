'use client';
import { useEffect, useState } from 'react';
import { uploadVideo } from '@/lib/video-upload';
import { useRouter } from 'next/navigation';

const TOKEN_HELP = [
  ['{{siteName}}', 'your site title'],
  ['{{authorName}}', 'author name'],
  ['{{siteUrl}}', 'your web address'],
  ['{{email}}', 'contact email'],
  ['{{analytics}}', 'auto text about Google Analytics (privacy page)'],
];

export default function PagesForm({ initial, defaults, builtIn, categories }) {
  const router = useRouter();
  const [tab, setTab] = useState('about');
  const [f, setF] = useState(() => JSON.parse(JSON.stringify(initial)));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const isBuiltIn = builtIn.includes(tab);
  const index = isBuiltIn || tab === 'menu' ? -1 : Number(tab);
  const page = isBuiltIn ? f[tab] : f.custom[index];
  const set = (k, field, v) => setF((x) => (builtIn.includes(k)
    ? { ...x, [k]: { ...x[k], [field]: v } }
    : { ...x, custom: x.custom.map((p, i) => (i === Number(k) ? { ...p, [field]: v } : p)) }));
  const path = page ? `/${isBuiltIn ? tab : page.slug}` : '';

  function addPage() {
    setF((x) => ({ ...x, custom: [...x.custom, { slug: '', title: '', description: '', body: '', series: '', duration: '', video: '', featured: false, seoTitle: '', image: '', noindex: false, draft: false }] }));
    setTab(String(f.custom.length));
  }
  function deletePage() {
    if (!confirm('Delete this page? It is removed when you save.')) return;
    setF((x) => ({ ...x, custom: x.custom.filter((_, i) => i !== index), menu: x.menu.filter((m) => m.href !== path) }));
    setTab('about');
  }
  async function uploadFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const key = tab;
    setError('');
    setBusy(true);
    setProgress(0);
    try {
      const v = await uploadVideo(file, setProgress);
      set(key, 'video', v.url);
      set(key, 'duration', v.duration);
      if (v.image) set(key, 'image', v.image);
      setToast('Video uploaded. Press Save changes. It plays after the site redeploys.');
    } catch (err) {
      setError(`Upload failed: ${err.message}.`);
    }
    setBusy(false);
    setProgress(null);
  }

  function addVideo() {
    const url = prompt('Paste a YouTube, Vimeo or .mp4 link');
    if (!url) return;
    if (!/(youtube\.com|youtu\.be|vimeo\.com)\/|\.(mp4|webm|ogg)(\?|$)/i.test(url)) return setError('Use a YouTube, Vimeo or .mp4 link.');
    const title = (prompt('Video title') || 'Video').replace(/[\[\]]/g, '');
    set(tab, 'body', `${page.body.trimEnd()}\n\n@[${title}](${url.trim()})\n`);
  }

  const setMenu = (menu) => setF((x) => ({ ...x, menu }));
  const editItem = (i, field, v) => setMenu(f.menu.map((m, n) => (n === i ? { ...m, [field]: v } : m)));
  function move(i, d) {
    const menu = [...f.menu];
    if (!menu[i + d]) return;
    [menu[i], menu[i + d]] = [menu[i + d], menu[i]];
    setMenu(menu);
  }
  const targets = [
    ...builtIn.map((k) => ({ label: f[k].title, href: `/${k}` })),
    ...f.custom.filter((p) => p.slug).map((p) => ({ label: p.title, href: `/${p.slug}` })),
    ...categories,
  ];

  function reset() {
    if (!confirm('Replace this page with the default text? Your changes to it will be lost after you save.')) return;
    setF((x) => ({ ...x, [tab]: { ...x[tab], ...defaults[tab] } }));
  }

  async function save(e) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'Could not save.'); setBusy(false); return; }
      setToast('Saved. Live in about a minute.');
      router.refresh();
    } catch {
      setError('Network error. Try saving again.');
    }
    setBusy(false);
  }

  return (
    <form className="editor" onSubmit={save}>
      <div className="tabs" role="tablist">
        {[...builtIn.map((k) => [k, k[0].toUpperCase() + k.slice(1)]), ...f.custom.map((p, i) => [String(i), p.title || 'New page']), ['menu', 'Menu']].map(([id, label]) => (
          <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
        <button type="button" className="btn btn-ghost btn-small" onClick={addPage}>Add page</button>
      </div>

      {tab === 'menu' && (
        <div className="card">
          <h2>Menu</h2>
          <small>All items show in the side menu. Tick Header or Footer to show them there too.</small>
          {f.menu.map((m, i) => (
            <div className="row" key={i}>
              <input className="input" aria-label="Menu name" placeholder="Name" value={m.label} onChange={(e) => editItem(i, 'label', e.target.value)} />
              <input className="input" aria-label="Menu link" placeholder="/page or https://" value={m.href} onChange={(e) => editItem(i, 'href', e.target.value)} />
              <div className="actions">
                <label><input type="checkbox" checked={m.header} onChange={(e) => editItem(i, 'header', e.target.checked)} /> Header</label>
                <label><input type="checkbox" checked={m.footer} onChange={(e) => editItem(i, 'footer', e.target.checked)} /> Footer</label>
                <button type="button" className="link-plain" onClick={() => move(i, -1)}>Up</button>
                <button type="button" className="link-plain" onClick={() => move(i, 1)}>Down</button>
                <button type="button" className="link-plain" onClick={() => setMenu(f.menu.filter((_, n) => n !== i))}>Remove</button>
              </div>
            </div>
          ))}
          <select className="input" value="" aria-label="Add menu item" onChange={(e) => {
            const t = targets.find((x) => x.href === e.target.value) || { label: '', href: '' };
            setMenu([...f.menu, { label: t.label.slice(0, 40), href: t.href, header: false, footer: false }]);
          }}>
            <option value="" disabled>Add menu item…</option>
            {targets.map((t) => <option key={t.href} value={t.href}>{t.label}</option>)}
            <option value="custom">Custom link</option>
          </select>
        </div>
      )}

      {page && (
      <div className="panel" key={tab}>
        <div className="card">
          <div className="field-head">
            <h2>{page.title || 'New page'}</h2>
            {(isBuiltIn || page.slug) && <a className="btn btn-ghost btn-small" href={path} target="_blank" rel="noopener noreferrer">View page</a>}
          </div>
          <label className="field"><span>Page title</span>
            <input className="input" value={page.title} maxLength={100} onChange={(e) => set(tab, 'title', e.target.value)} />
          </label>
          {!isBuiltIn && (
            <>
              <label className="field"><span>Web address (yoursite.com/…)</span>
                <input className="input" value={page.slug} maxLength={80} placeholder="made from the title if empty" onChange={(e) => set(tab, 'slug', e.target.value)} />
              </label>
              <label className="field"><span>Upload video from your laptop (.mp4 or .webm, up to 25 MB)</span>
                <input className="input" type="file" accept="video/mp4,video/webm" disabled={busy} onChange={uploadFile} />
                {progress !== null && <small role="status">Uploading {progress}%. Keep this page open.</small>}
              </label>
              <label className="field"><span>Video series name (heading of the side list)</span>
                <input className="input" value={page.series || ''} maxLength={40} placeholder="Videos" onChange={(e) => set(tab, 'series', e.target.value)} />
              </label>
              <label className="field"><span>Video length (filled in on upload)</span>
                <input className="input" value={page.duration || ''} maxLength={8} placeholder="2:05" onChange={(e) => set(tab, 'duration', e.target.value)} />
              </label>
              <label className="field"><span>Main video link (makes this a video page)</span>
                <input className="input" value={page.video || ''} maxLength={500} placeholder="YouTube, Vimeo or .mp4 link" onChange={(e) => set(tab, 'video', e.target.value)} />
              </label>
              <label><input type="checkbox" checked={!!page.featured} disabled={!page.video} onChange={(e) => set(tab, 'featured', e.target.checked)} /> Feature this video on the home page (newest 4 show)</label>
              <label><input type="checkbox" checked={!!page.draft} onChange={(e) => set(tab, 'draft', e.target.checked)} /> Draft (hidden from visitors)</label>
            </>
          )}
          <label className="field"><span>SEO title (empty = page title)</span>
            <input className="input" value={page.seoTitle} maxLength={100} onChange={(e) => set(tab, 'seoTitle', e.target.value)} />
          </label>
          <label className="field">
            <div className="field-head"><span>Description (shown in Google)</span>
              <small className={`count ${page.description.length >= 70 && page.description.length <= 160 ? 'ok' : 'warn'}`}>{page.description.length}/160</small>
            </div>
            <textarea className="input" rows={2} maxLength={300} value={page.description} onChange={(e) => set(tab, 'description', e.target.value)} />
          </label>
          <label className="field"><span>Share image link (https://… or /images/…)</span>
            <input className="input" value={page.image} maxLength={500} onChange={(e) => set(tab, 'image', e.target.value)} />
          </label>
          <label><input type="checkbox" checked={page.noindex} onChange={(e) => set(tab, 'noindex', e.target.checked)} /> Hide from search engines</label>
        </div>

        {tab === 'contact' && (
          <div className="card">
            <h2>Contact details</h2>
            <small>Only filled fields are shown. With an email, visitors also get a message form.</small>
            <div className="row">
              <label className="field"><span>Email</span>
                <input className="input" type="email" value={page.email} maxLength={120} placeholder="you@example.com" onChange={(e) => set('contact', 'email', e.target.value)} />
              </label>
              <label className="field"><span>Phone</span>
                <input className="input" type="tel" value={page.phone} maxLength={40} placeholder="+91 98765 43210" onChange={(e) => set('contact', 'phone', e.target.value)} />
              </label>
            </div>
            <label className="field"><span>Address</span>
              <textarea className="input" rows={2} maxLength={250} value={page.address} onChange={(e) => set('contact', 'address', e.target.value)} />
            </label>
            <label className="field"><span>Hours or reply time</span>
              <input className="input" value={page.hours} maxLength={120} placeholder="We reply within 24 hours" onChange={(e) => set('contact', 'hours', e.target.value)} />
            </label>
          </div>
        )}

        <div className="card">
          <div className="field-head">
            <h2>Page text</h2>
            <button type="button" className="btn btn-ghost btn-small" onClick={addVideo}>Add video</button>
          </div>
          <label className="field">
            <textarea className="input input-body" rows={16} value={page.body} maxLength={20000} onChange={(e) => set(tab, 'body', e.target.value)} aria-label="Page text" />
            <small>
              Use <code>## Heading</code>, <code>**bold**</code>, <code>- list</code> and <code>[text](https://link)</code>. Links like <code>/contact</code> and <code>mailto:you@site.com</code> also work.
            </small>
          </label>
          <details className="tokens">
            <summary>Auto-fill words you can use</summary>
            <ul>
              {TOKEN_HELP.map(([t, h]) => <li key={t}><code>{t}</code> {h}</li>)}
            </ul>
          </details>
          <div className="actions">
            {isBuiltIn
              ? <button type="button" className="link-plain" onClick={reset}>Reset this page to default text</button>
              : <button type="button" className="link-plain" onClick={deletePage}>Delete this page</button>}
          </div>
        </div>
      </div>
      )}

      <div className="savebar">
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : 'Save changes'}</button>
        {error && <span className="msg msg-error" role="alert" style={{ padding: '0.3rem 0.8rem' }}>{error}</span>}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </form>
  );
}
