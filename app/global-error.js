'use client';
import { useEffect } from 'react';

// Last safety net: used when the root layout itself fails. It must render its own <html> and <body>.
export default function GlobalError({ error }) {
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
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '3rem 1.25rem', textAlign: 'center' }}>
        <h1>Page is reloading…</h1>
        <p>Something went wrong. If it does not reload by itself, <a href="/">go to the home page</a>.</p>
      </body>
    </html>
  );
}
