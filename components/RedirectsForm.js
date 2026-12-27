'use client';
import { useState } from 'react';

export default function RedirectsForm({ initial }) {
  const [rows, setRows] = useState(initial);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/redirects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ redirects: rows }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ error: d.error || 'Could not save.' });
      else {
        setRows(d.redirects);
        setMsg({ ok: 'Saved. It can take up to a minute to work.' });
      }
    } catch {
      setMsg({ error: 'Network error. Try again.' });
    }
    setBusy(false);
  }

  return (
    <form className="editor" onSubmit={save}>
      {rows.map((r, i) => (
        <div className="seo-box" key={i} style={{ padding: '0.8rem' }}>
          <div className="row">
            <label className="field"><span>From (old link)</span><input className="input" value={r.from} onChange={(e) => set(i, 'from', e.target.value)} placeholder="/blog/old-post" /></label>
            <label className="field"><span>To (new link)</span><input className="input" value={r.to} onChange={(e) => set(i, 'to', e.target.value)} placeholder="/worlds/new-post" /></label>
          </div>
          <label className="check"><input type="checkbox" checked={!!r.temporary} onChange={(e) => set(i, 'temporary', e.target.checked)} /><span>Temporary redirect</span></label>
          <div className="actions"><button type="button" className="btn btn-ghost btn-small" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></div>
        </div>
      ))}
      {msg && <p className={msg.error ? 'msg msg-error' : 'msg'} role="status">{msg.error || msg.ok}</p>}
      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={() => setRows([...rows, { from: '', to: '', temporary: false }])}>Add redirect</button>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}
