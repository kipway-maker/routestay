"use client";

import { Hotel } from "@/lib/amadeus";
import { Filters, DEFAULT_FILTERS, ALL_SOURCES, SOURCE_META, HotelSource } from "@/components/FilterBar";
import { useEscape } from "@/lib/use-escape";

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: Filters;
  onChange: (f: Filters) => void;
  hotels: Hotel[];
  filteredCount: number;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 style={{
      fontSize: "16px", fontWeight: 800, color: "#1B2D4B",
      marginBottom: "16px", fontFamily: "var(--font-nunito), sans-serif",
    }}>
      {children}
    </h3>
  );
}

function Divider() {
  return <div style={{ height: "1px", background: "#f3f4f6", margin: "24px 0" }} />;
}

function PillBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "11px 16px", borderRadius: "24px",
        border: active ? "2px solid #1B2D4B" : "1.5px solid #e5e7eb",
        background: active ? "#1B2D4B" : "#fff",
        color: active ? "#fff" : "#1B2D4B",
        fontSize: "13px", fontWeight: 600, cursor: "pointer", transition: "all 0.15s",
      }}
    >
      {label}
    </button>
  );
}

export default function FilterModal({
  isOpen, onClose, filters, onChange, hotels, filteredCount,
}: FilterModalProps) {
  useEscape(isOpen, onClose);
  // Un critère sans donnée viderait la liste : on ne le propose pas
  const hasRatings = hotels.some((h) => h.rating !== null);
  const sources = ALL_SOURCES.filter((src) => hotels.some((h) => h.source === src));

  const hasActive =
    filters.maxPrice !== null ||
    filters.maxDetourMin !== null ||
    filters.minRating !== null ||
    filters.sortBy !== "default" ||
    filters.sources.length < DEFAULT_FILTERS.sources.length;

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0,
          background: "rgba(0,0,0,0.4)",
          zIndex: 2000,
          backdropFilter: "blur(2px)",
        }}
      />

      {/* Panel */}
      <div className="kw-modal" role="dialog" aria-modal="true" aria-label="Filtres" style={{
        position: "fixed",
        top: "50%", left: "50%",
        transform: "translate(-50%, -50%)",
        width: "min(560px, calc(100vw - 40px))",
        maxHeight: "88dvh",
        background: "#FFFFFF",
        borderRadius: "20px",
        boxShadow: "0 24px 80px rgba(0,0,0,0.22)",
        zIndex: 2001,
        display: "flex", flexDirection: "column",
        overflow: "hidden",
      }}>

        {/* Header */}
        <div style={{
          padding: "16px 24px",
          borderBottom: "1px solid #f3f4f6",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          flexShrink: 0,
        }}>
          <button
            onClick={onClose}
            aria-label="Fermer"
            autoFocus
            style={{
              width: "40px", height: "40px", borderRadius: "50%",
              border: "1.5px solid #e5e7eb", background: "none",
              cursor: "pointer", fontSize: "18px", lineHeight: 1,
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#1B2D4B",
            }}
          >
            ×
          </button>
          <span style={{
            fontWeight: 800, fontSize: "15px", color: "#1B2D4B",
            fontFamily: "var(--font-nunito), sans-serif",
          }}>
            Filtres
          </span>
          <div style={{ width: "40px" }} />
        </div>

        {/* Scrollable body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px" }}>

          {/* Détour */}
          <SectionTitle>Détour</SectionTitle>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {([
              { label: "Peu importe", value: null },
              { label: "5 min max", value: 5 },
              { label: "15 min max", value: 15 },
              { label: "30 min max", value: 30 },
            ] as { label: string; value: number | null }[]).map((opt) => (
              <PillBtn
                key={String(opt.value)}
                label={opt.label}
                active={filters.maxDetourMin === opt.value}
                onClick={() => onChange({ ...filters, maxDetourMin: opt.value })}
              />
            ))}
          </div>

          <Divider />

          {/* Prix */}
          <SectionTitle>Budget par nuit</SectionTitle>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            {([
              { label: "Tous les budgets", sub: "Aucune limite", value: null, emoji: "✦" },
              { label: "Économique", sub: "Moins de 80 €", value: 80, emoji: "💰" },
              { label: "Milieu de gamme", sub: "Moins de 130 €", value: 130, emoji: "🏨" },
              { label: "Confort+", sub: "Moins de 200 €", value: 200, emoji: "⭐" },
            ] as { label: string; sub: string; value: number | null; emoji: string }[]).map((opt) => {
              const active = filters.maxPrice === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  onClick={() => onChange({ ...filters, maxPrice: opt.value })}
                  style={{
                    display: "flex", flexDirection: "column", alignItems: "flex-start",
                    gap: "3px", padding: "12px 14px",
                    borderRadius: "14px",
                    border: active ? "2px solid #1B2D4B" : "1.5px solid #e5e7eb",
                    background: active ? "#1B2D4B" : "#fff",
                    cursor: "pointer", transition: "all 0.15s", textAlign: "left",
                  }}
                >
                  <span style={{ fontSize: "16px" }}>{opt.emoji}</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: active ? "#fff" : "#1B2D4B" }}>{opt.label}</span>
                  <span style={{ fontSize: "11px", color: active ? "rgba(255,255,255,0.6)" : "#6B7280" }}>{opt.sub}</span>
                </button>
              );
            })}
          </div>

          <Divider />

          {hasRatings && (<>
          {/* Note */}
          <SectionTitle>Note minimale</SectionTitle>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {([
              { label: "Toutes", value: null },
              { label: "★ 4+", value: 4 },
              { label: "★ 4.5+", value: 4.5 },
            ] as { label: string; value: number | null }[]).map((opt) => (
              <PillBtn
                key={String(opt.value)}
                label={opt.label}
                active={filters.minRating === opt.value}
                onClick={() => onChange({ ...filters, minRating: opt.value })}
              />
            ))}
          </div>

          <Divider />
          </>)}

          {sources.length > 1 && (<>
          {/* Annonceurs */}
          <SectionTitle>Sites de réservation</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {sources.map((src: HotelSource) => {
              const meta = SOURCE_META[src];
              const active = filters.sources.includes(src);
              const toggle = () => {
                const next = active
                  ? filters.sources.filter((s) => s !== src)
                  : [...filters.sources, src];
                if (next.length === 0) return;
                onChange({ ...filters, sources: next });
              };
              return (
                <button
                  key={src}
                  onClick={toggle}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    padding: "12px 16px", borderRadius: "12px", cursor: "pointer",
                    border: active ? `2px solid ${meta.color}` : "2px solid #F3F4F6",
                    background: active ? `${meta.color}12` : "#FAFAFA",
                    transition: "all 0.15s", textAlign: "left",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    {/* Pastille couleur */}
                    <div style={{
                      width: "10px", height: "10px", borderRadius: "50%",
                      background: meta.color, flexShrink: 0,
                    }}/>
                    <span style={{ fontSize: "14px", fontWeight: active ? 700 : 500, color: "#1B2D4B" }}>
                      {meta.label}
                    </span>
                  </div>
                  {/* Toggle */}
                  <div style={{
                    width: "22px", height: "22px", borderRadius: "50%", flexShrink: 0,
                    border: active ? `2px solid ${meta.color}` : "2px solid #E5E7EB",
                    background: active ? meta.color : "transparent",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "11px", color: "#fff", transition: "all 0.15s",
                  }}>
                    {active && "✓"}
                  </div>
                </button>
              );
            })}
          </div>

          <Divider />
          </>)}

          {/* Tri */}
          <SectionTitle>Trier par</SectionTitle>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {([
              { label: "Ordre par défaut", value: "default" },
              { label: "Prix croissant", value: "price_asc" },
              { label: "Meilleure note", value: "rating_desc" },
              { label: "Moins de détour", value: "detour_asc" },
            ] as { label: string; value: Filters["sortBy"] }[]).filter((opt) => hasRatings || opt.value !== "rating_desc").map((opt, i, arr) => (
              <button
                key={opt.value}
                onClick={() => onChange({ ...filters, sortBy: opt.value })}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "14px 0",
                  background: "none", border: "none",
                  borderBottom: i < arr.length - 1 ? "1px solid #f3f4f6" : "none",
                  cursor: "pointer", textAlign: "left",
                  fontSize: "14px", color: "#1B2D4B",
                  fontWeight: filters.sortBy === opt.value ? 700 : 400,
                }}
              >
                {opt.label}
                <div style={{
                  width: "22px", height: "22px", borderRadius: "50%",
                  border: filters.sortBy === opt.value ? "2px solid #1B2D4B" : "2px solid #e5e7eb",
                  background: filters.sortBy === opt.value ? "#1B2D4B" : "transparent",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "10px", color: "#fff", flexShrink: 0,
                  transition: "all 0.15s",
                }}>
                  {filters.sortBy === opt.value && "✓"}
                </div>
              </button>
            ))}
          </div>

        </div>

        {/* Footer */}
        <div style={{
          padding: "16px 24px",
          borderTop: "1px solid #f3f4f6",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          flexShrink: 0, background: "#fff",
        }}>
          <button
            onClick={() => onChange(DEFAULT_FILTERS)}
            disabled={!hasActive}
            style={{
              background: "none", border: "none",
              cursor: hasActive ? "pointer" : "default",
              fontSize: "13px", fontWeight: 600,
              color: hasActive ? "#1B2D4B" : "#6B7280",
              textDecoration: hasActive ? "underline" : "none",
              padding: "8px 0",
            }}
          >
            Tout effacer
          </button>
          <button
            onClick={onClose}
            style={{
              padding: "12px 28px", borderRadius: "12px",
              border: "none", background: "#1B2D4B",
              color: "#fff", fontSize: "14px", fontWeight: 700,
              cursor: "pointer", fontFamily: "var(--font-nunito), sans-serif",
            }}
          >
            Afficher {filteredCount} hôtel{filteredCount !== 1 ? "s" : ""}
          </button>
        </div>
      </div>
    </>
  );
}
