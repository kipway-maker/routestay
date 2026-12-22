import { useEffect, useRef } from "react";

/** Touche Échap : ferme la fenêtre ouverte. */
export function useEscape(active: boolean, onEscape: () => void) {
  const callback = useRef(onEscape);
  useEffect(() => { callback.current = onEscape; });
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") callback.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);
}
