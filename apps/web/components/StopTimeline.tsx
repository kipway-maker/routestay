"use client";

import { useEffect, useRef, useState } from "react";
import { pointAtPct } from "@/lib/route-utils";

interface Props {
  pct: number | null;
  loading: boolean;
  coordinates: [number, number][];
  timeAt: (pct: number) => string;
  /** Pendant le glissement */
  onMove: (pct: number) => void;
  /** Étape choisie : lance la recherche */
  onCommit: (pct: number) => void;
}

const clamp = (pct: number) => Math.max(2, Math.min(98, Math.round(pct)));

/** Ligne départ → arrivée : on clique, on glisse (souris ou doigt) ou on utilise les flèches du clavier. */
export default function StopTimeline({ pct, loading, coordinates, timeAt, onMove, onCommit }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startPct = useRef<number | null>(null); // position avant glissement, null si on ne glisse pas
  const keyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cities = useRef<Map<number, string>>(new Map());
  const [hoverPct, setHoverPct] = useState<number | null>(null);
  const [hoverCity, setHoverCity] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => { cities.current.clear(); }, [coordinates]);
  useEffect(() => () => {
    if (keyTimer.current) clearTimeout(keyTimer.current);
    if (cityTimer.current) clearTimeout(cityTimer.current);
  }, []);

  function pctAt(clientX: number): number {
    const r = trackRef.current!.getBoundingClientRect();
    return clamp(((clientX - r.left) / r.width) * 100);
  }

  function hover(next: number) {
    setHoverPct(next);
    setHoverCity(cities.current.get(next) ?? null);
    if (cityTimer.current) clearTimeout(cityTimer.current);
    if (cities.current.has(next) || coordinates.length < 2) return;
    cityTimer.current = setTimeout(() => {
      const { lat, lng } = pointAtPct(coordinates, next);
      fetch(`/api/reverse-geocode?lat=${lat}&lng=${lng}`)
        .then((r) => r.json())
        .then(({ city }) => { if (city) { cities.current.set(next, city); setHoverCity(city); } })
        .catch(() => {});
    }, 300);
  }

  function endHover() {
    setHoverPct(null);
    if (cityTimer.current) clearTimeout(cityTimer.current);
  }

  function handleKey(e: React.KeyboardEvent) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
    if (!(e.key in steps) || pct === null) return;
    e.preventDefault();
    const next = clamp(pct + steps[e.key]);
    onMove(next);
    if (keyTimer.current) clearTimeout(keyTimer.current);
    keyTimer.current = setTimeout(() => onCommit(next), 600);
  }

  const pinColor = loading ? "#6B7280" : "#2EC4A5";

  return (
    <div
      ref={trackRef}
      data-tutorial="timeline"
      className="kw-track"
      role="slider"
      tabIndex={0}
      aria-label="Heure de votre étape"
      aria-valuemin={2}
      aria-valuemax={98}
      aria-valuenow={pct ?? 50}
      aria-valuetext={pct === null ? undefined : timeAt(pct)}
      onKeyDown={handleKey}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        startPct.current = pct ?? 50;
        setDragging(true);
        endHover();
        onMove(pctAt(e.clientX));
      }}
      onPointerMove={(e) => {
        if (startPct.current !== null) onMove(pctAt(e.clientX));
        else if (e.pointerType === "mouse") hover(pctAt(e.clientX));
      }}
      onPointerUp={(e) => {
        if (startPct.current === null) return;
        const next = pctAt(e.clientX);
        const moved = next !== startPct.current;
        startPct.current = null;
        setDragging(false);
        if (moved) onCommit(next);
      }}
      onPointerCancel={() => {
        // Le doigt faisait défiler la page : l'étape reste où elle était
        if (startPct.current !== null) onMove(startPct.current);
        startPct.current = null;
        setDragging(false);
      }}
      onPointerLeave={endHover}
      style={{
        position: "relative", height: "44px", display: "flex", alignItems: "center",
        cursor: dragging ? "grabbing" : "pointer", touchAction: "pan-y", userSelect: "none", borderRadius: "8px",
      }}
    >
      {/* Rail */}
      <div style={{ position: "absolute", left: 0, right: 0, height: "4px", background: "#E2E8F0", borderRadius: "2px", top: "50%", transform: "translateY(-50%)" }}>
        {pct !== null && (
          <div style={{ width: `${pct}%`, height: "100%", background: "linear-gradient(to right, #2EC4A5, #72D6BE)", borderRadius: "2px" }} />
        )}
      </div>
      <div style={{ position: "absolute", left: 0, width: "9px", height: "9px", borderRadius: "50%", background: "#94A3B8", top: "50%", transform: "translateY(-50%)" }} />
      <div style={{ position: "absolute", right: 0, width: "9px", height: "9px", borderRadius: "50%", background: "#94A3B8", top: "50%", transform: "translateY(-50%)" }} />

      {/* Heure et ville sous la souris */}
      {hoverPct !== null && !dragging && hoverPct !== pct && (
        <div style={{ position: "absolute", left: `${hoverPct}%`, bottom: "50%", transform: "translateX(-50%)", pointerEvents: "none", zIndex: 11, paddingBottom: "8px" }}>
          <div style={{ background: "#1B2D4B", color: "#fff", fontSize: "11px", fontWeight: 700, padding: "4px 9px", borderRadius: "10px", whiteSpace: "nowrap", boxShadow: "0 3px 10px rgba(0,0,0,0.2)" }}>
            {timeAt(hoverPct)}{hoverCity ? ` · ${hoverCity}` : ""}
          </div>
        </div>
      )}

      {/* Repère d'étape */}
      {pct !== null && (
        <div style={{ position: "absolute", left: `${pct}%`, top: "50%", transform: "translate(-50%, -50%)", zIndex: 10, pointerEvents: "none" }}>
          <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: pinColor, border: "3px solid #fff", boxShadow: "0 0 0 3px rgba(46,196,165,0.3), 0 2px 6px rgba(0,0,0,0.2)", transition: "background 0.2s" }} />
          <div style={{ position: "absolute", bottom: "calc(100% + 4px)", left: "50%", transform: "translateX(-50%)", background: pinColor, color: "#fff", fontSize: "12px", fontWeight: 800, padding: "3px 9px", borderRadius: "9px", whiteSpace: "nowrap", fontFamily: "var(--font-nunito), sans-serif", transition: "background 0.2s" }}>
            {timeAt(pct)}
          </div>
        </div>
      )}
    </div>
  );
}
