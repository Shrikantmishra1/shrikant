'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CategoriesForm({ initial, counts = {} }) {
  const router = useRouter();
  const [rows, setRows] = useState(() => initial.map((c) => ({ ...c })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const update = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const add = () => setRows((r) => [...r, { slug: '', name: '', description: '' }]);
  const move = (i, d) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  function remove(i) {
    const c = rows[i];
    const n = counts[c.slug] || 0;
    const msg = n
      ? `Delete "${c.name}"? ${n} post(s) use it and will show no category. The posts are not deleted.`
      : `Delete "${c.name || 'this category'}"?`;
    if (!confirm(msg)) return;
    setRows((r) => r.filter((_, j) => j !== i));
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories: rows }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'Could not save.'); setBusy(false); return; }
      setRows(d.categories.map((c) => ({ ...c })));
      setToast('Saved. Live in about a minute.');
      router.refresh();
    } catch {
      setError('Network error. Try saving again.');
    }
    setBusy(false);
  }

  return (
    <form className="editor" onSubmit={save}>
      <ul className="cat-admin">
        {rows.map((c, i) => (
          <li key={c.slug || `new-${i}`} className="card cat-row">
            <div className="cat-row-main">
              <label className="field">
                <span>Name</span>
                <input className="input" value={c.name} maxLength={40} placeholder="e.g. Sports" onChange={(e) => update(i, 'name', e.target.value)} />
              </label>
              <label className="field">
                <span>Short description (optional)</span>
                <input className="input" value={c.description} maxLength={200} placeholder="Shown at the top of the category page" onChange={(e) => update(i, 'description', e.target.value)} />
              </label>
              <small className="muted">
                {c.slug ? <>Link: <code>/category/{c.slug}</code> · {counts[c.slug] || 0} post(s)</> : 'The link is made from the name when you save.'}
              </small>
            </div>
            <div className="cat-row-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down">↓</button>
              <button type="button" className="link-danger" onClick={() => remove(i)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>

      {!rows.length && <p className="muted">No categories yet. Add your first one.</p>}

      <div className="actions">
        <button type="button" className="btn btn-ghost" onClick={add}>+ Add category</button>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save categories'}</button>
      </div>
      {error && <p className="msg msg-error" role="alert">{error}</p>}
      {toast && <p className="msg" role="status">{toast}</p>}
    </form>
  );
}
