'use client';
import { useEffect } from 'react';

// Shown instead of "Application error: a client-side exception has occurred".
// After a new deployment an open or cached page can ask for files that no longer exist;
// one automatic reload fetches the fresh page and fixes it (also for Googlebot).
export default function Error({ error, reset }) {
  useEffect(() => {
    try {
      const last = Number(sessionStorage.getItem('auto-reload-at') || 0);
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem('auto-reload-at', String(Date.now()));
        window.location.reload();
      }
    } catch {
      /* storage blocked: just show the message */
    }
  }, [error]);

  return (
    <section className="empty">
      <h1>Page is reloading…</h1>
      <p>Something went wrong while showing this page. If it does not reload by itself, try again or go back home.</p>
      <p className="actions">
        <button className="btn" type="button" onClick={() => reset()}>Try again</button>
        <a className="btn btn-ghost" href="/">Go to home</a>
      </p>
    </section>
  );
}
