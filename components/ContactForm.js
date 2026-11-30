'use client';
import { useState } from 'react';

// No server needed: opens the visitor's own email app with the message filled in.
export default function ContactForm({ email, siteName }) {
  const [f, setF] = useState({ name: '', from: '', subject: '', message: '' });
  const [copied, setCopied] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  function submit(e) {
    e.preventDefault();
    const subject = f.subject.trim() || `Message from ${f.name.trim() || 'a reader'} (${siteName})`;
    const body = `${f.message.trim()}\n\n--\n${f.name.trim()}${f.from.trim() ? `\n${f.from.trim()}` : ''}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <form className="contact-form" onSubmit={submit}>
      <h2>Send us a message</h2>
      <div className="row">
        <label className="field"><span>Your name</span>
          <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} required autoComplete="name" maxLength={80} />
        </label>
        <label className="field"><span>Your email</span>
          <input className="input" type="email" value={f.from} onChange={(e) => set('from', e.target.value)} required autoComplete="email" maxLength={120} />
        </label>
      </div>
      <label className="field"><span>Subject</span>
        <input className="input" value={f.subject} onChange={(e) => set('subject', e.target.value)} maxLength={120} />
      </label>
      <label className="field"><span>Message</span>
        <textarea className="input" rows={6} value={f.message} onChange={(e) => set('message', e.target.value)} required maxLength={3000} />
      </label>
      <div className="actions">
        <button className="btn">Send message</button>
        <button type="button" className="btn btn-ghost" onClick={copy}>{copied ? 'Copied' : 'Copy email address'}</button>
      </div>
      <small className="muted">This opens your email app with the message ready to send to {email}.</small>
    </form>
  );
}
