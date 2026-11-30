'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const TABS = [['about', 'About'], ['contact', 'Contact'], ['privacy', 'Privacy']];
const TOKEN_HELP = [
  ['{{siteName}}', 'your site title'],
  ['{{authorName}}', 'author name'],
  ['{{siteUrl}}', 'your web address'],
  ['{{email}}', 'contact email'],
  ['{{analytics}}', 'auto text about Google Analytics (privacy page)'],
];

export default function PagesForm({ initial, defaults, info }) {
  const router = useRouter();
  const [tab, setTab] = useState('about');
  const [f, setF] = useState(() => JSON.parse(JSON.stringify(initial)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const set = (k, field, v) => setF((x) => ({ ...x, [k]: { ...x[k], [field]: v } }));
  const page = f[tab];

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
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      <div className="panel" key={tab}>
        <div className="card">
          <div className="field-head">
            <h2>{info[tab].label} page</h2>
            <a className="btn btn-ghost btn-small" href={info[tab].path} target="_blank" rel="noopener noreferrer">View page</a>
          </div>
          <label className="field"><span>Page title</span>
            <input className="input" value={page.title} maxLength={100} onChange={(e) => set(tab, 'title', e.target.value)} />
          </label>
          <label className="field">
            <div className="field-head"><span>Description (shown in Google)</span>
              <small className={`count ${page.description.length >= 70 && page.description.length <= 160 ? 'ok' : 'warn'}`}>{page.description.length}/160</small>
            </div>
            <textarea className="input" rows={2} maxLength={300} value={page.description} onChange={(e) => set(tab, 'description', e.target.value)} />
          </label>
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
          <h2>Page text</h2>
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
            <button type="button" className="link-plain" onClick={reset}>Reset this page to default text</button>
          </div>
        </div>
      </div>

      <div className="savebar">
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save pages'}</button>
        {error && <span className="msg msg-error" role="alert" style={{ padding: '0.3rem 0.8rem' }}>{error}</span>}
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </form>
  );
}
