import { useEffect, useState, useSyncExternalStore } from 'react';
import { onSaveState, saveState } from './store.ts';

/**
 * The save's true state beside the turn count: "Saving…" while a write is on its way, a tick
 * once the browser has stored it, a warning if it refused. Never says saved before it is.
 */
export function SaveMark() {
  const st = useSyncExternalStore(onSaveState, saveState);
  // the tick fades after a moment; a failure stays until the next good save
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (!st.savedAt) return;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), 2500);
    return () => clearTimeout(t);
  }, [st.savedAt]);
  if (st.pending)
    return (
      <span className="save-mark" role="status">
        Saving…
      </span>
    );
  if (st.error)
    return (
      <span className="save-mark bad" role="alert" title={`Not saved: ${st.error}`}>
        ⚠ Not saved
      </span>
    );
  if (fresh)
    return (
      <span className="save-mark ok" role="status">
        ✓ Saved
      </span>
    );
  return null;
}
