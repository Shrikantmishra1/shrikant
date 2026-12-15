'use client';
import { useEffect, useState } from 'react';

// Red pulsing dot, shown only while at least one match is actually live.
export default function LiveBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let dead = false;
    const load = () =>
      fetch('/api/live')
        .then((r) => r.json())
        .then((j) => !dead && setCount(Number(j.count) || 0))
        .catch(() => {});
    load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 60_000);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, []);
  if (!count) return null;
  return <span className="live-dot" role="img" aria-label={`${count} live`} title={`${count} live now`} />;
}
