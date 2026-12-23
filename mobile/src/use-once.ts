// Un double toucher n'envoie qu'une demande : tant qu'une demande est en cours,
// les suivantes sont ignorées et `busy` rend les boutons inactifs.
import { useCallback, useRef, useState } from 'react';

export function useOnce(): { busy: boolean; once: (send: () => Promise<void>) => Promise<void> } {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const once = useCallback(async (send: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await send();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, once };
}
