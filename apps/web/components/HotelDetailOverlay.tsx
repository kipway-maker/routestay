"use client";

import { useRef, useState } from "react";
import { Hotel } from "@/lib/amadeus";
import { buildHotelsAffiliateUrl, getCheckDates } from "@/lib/affiliate";
import { SOURCE_META } from "@/components/FilterBar";
import { useEscape } from "@/lib/use-escape";

interface Props {
  hotel: Hotel;
  estimatedArrival: string | null;
  departureDate: string | null; // "YYYY-MM-DD"
  onClose: () => void;
}

function timeToMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}


export default function HotelDetailOverlay({ hotel, estimatedArrival, departureDate, onClose }: Props) {
  const photos = (hotel.images?.length ? hotel.images : [hotel.imageUrl]).slice(0, 10);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [photoHover, setPhotoHover] = useState(false);
  const [hoveredArrow, setHoveredArrow] = useState<"left" | "right" | null>(null);
  const [copied, setCopied] = useState(false);
  const swipeStart = useRef<number | null>(null);
  useEscape(true, onClose);

  const isLate = !!(
    estimatedArrival &&
    hotel.checkinDeadline &&
    timeToMin(estimatedArrival) > timeToMin(hotel.checkinDeadline)
  );

  // Utilise le lien affilié propre à la source de l'hôtel.
  // Si absent (ex: OSM/mock), fallback vers Hotels.com CJ.
  const { checkIn, checkOut } = getCheckDates(departureDate);
  const fallbackUrl = buildHotelsAffiliateUrl({
    name: hotel.name,
    city: hotel.city,
    lat: hotel.lat,
    lng: hotel.lng,
    checkIn,
    checkOut,
  });
  const bookingUrl = hotel.bookingUrl ?? fallbackUrl;

  // Label du CTA selon la source
  const SOURCE_CTA: Record<string, string> = {
    booking:     "Booking.com",
    tripadvisor: "TripAdvisor",
    hotels_com:  "Hotels.com",
    osm:         "Booking.com",  // OSM → lien Booking.com (trouve la fiche exacte)
    mock:        "Booking.com",
  };
  const ctaSource = SOURCE_CTA[hotel.source ?? "osm"] ?? "Booking.com";

  async function handleShare() {
    const arrivalPart = estimatedArrival ? `, arrivée vers ${estimatedArrival}` : "";
    const place = hotel.city ? ` à ${hotel.city}` : "";
    const shareText = `J'ai trouvé un hôtel sur notre route : ${hotel.name}${place}${arrivalPart}. ${bookingUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${hotel.name} · Kipway`, text: shareText });
      } catch { /* cancelled */ }
    } else {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch { /* presse-papiers refusé */ }
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0,
          background: "rgba(0,0,0,0.35)",
          zIndex: 3000,
          backdropFilter: "blur(2px)",
          WebkitBackdropFilter: "blur(2px)",
        }}
      />

      {/* Panel */}
      <div className="kw-modal" role="dialog" aria-modal="true" aria-label={hotel.name} style={{
        position: "fixed",
        top: "50%", left: "50%",
        transform: "translate(-50%, -50%)",
        width: "min(480px, calc(100vw - 40px))",
        maxHeight: "90dvh",
        background: "#FFFFFF",
        borderRadius: "24px",
        boxShadow: "0 32px 80px rgba(0,0,0,0.25)",
        zIndex: 3001,
        overflow: "hidden",
        display: "flex", flexDirection: "column",
      }}>

        {/* ── CAROUSEL ── */}
        <div
          className="kw-modal-photo"
          onTouchStart={(e) => { swipeStart.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (swipeStart.current === null) return;
            const dx = e.changedTouches[0].clientX - swipeStart.current;
            swipeStart.current = null;
            if (Math.abs(dx) > 40) setPhotoIdx((i) => Math.max(0, Math.min(photos.length - 1, i + (dx < 0 ? 1 : -1))));
          }}
          style={{ position: "relative", height: "260px", flexShrink: 0, background: "#f3f4f6" }}
          onMouseEnter={() => setPhotoHover(true)}
          onMouseLeave={() => { setPhotoHover(false); setHoveredArrow(null); }}
        >
          {/* Zones de navigation — 38% gauche/droite */}
          {(["left", "right"] as const).map((side) => {
            const isLeft = side === "left";
            const isHov = hoveredArrow === side;
            const canNav = isLeft ? photoIdx > 0 : photoIdx < photos.length - 1;
            return (
              <div
                key={side}
                onMouseEnter={() => setHoveredArrow(side)}
                onMouseLeave={() => setHoveredArrow(null)}
                onClick={() => canNav && (isLeft ? setPhotoIdx((i) => i - 1) : setPhotoIdx((i) => i + 1))}
                style={{
                  position: "absolute", top: 0, bottom: 0, zIndex: 2,
                  left: isLeft ? 0 : undefined, right: isLeft ? undefined : 0,
                  width: "38%", cursor: canNav ? "pointer" : "default",
                  display: "flex", alignItems: "center",
                  justifyContent: isLeft ? "flex-start" : "flex-end",
                  paddingLeft: isLeft ? "14px" : 0, paddingRight: isLeft ? 0 : "14px",
                  background: isHov && canNav
                    ? isLeft ? "linear-gradient(to right, rgba(0,0,0,0.22), transparent)"
                             : "linear-gradient(to left, rgba(0,0,0,0.22), transparent)"
                    : "transparent",
                  transition: "background 0.18s",
                }}
              >
                <span className="kw-photo-arrow" data-off={canNav ? undefined : ""} style={{
                  fontSize: "32px", fontWeight: 300, color: "#fff",
                  opacity: isHov && canNav ? 1 : 0,
                  transform: isHov ? "scale(1)" : "scale(0.8)",
                  transition: "opacity 0.18s, transform 0.18s",
                  lineHeight: 1, textShadow: "0 2px 8px rgba(0,0,0,0.4)", userSelect: "none",
                }}>{isLeft ? "‹" : "›"}</span>
              </div>
            );
          })}
          <img
            key={photoIdx}
            src={photos[photoIdx]}
            alt={hotel.name}
            style={{ width: "100%", height: "100%", objectFit: "cover", transition: "opacity 0.2s" }}
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/hotel-sans-photo.svg"; }}
          />


          {/* Dots */}
          {photos.length > 1 && (
            <div style={{
              position: "absolute", bottom: "48px", left: "50%", transform: "translateX(-50%)",
              display: "flex", gap: "6px",
            }}>
              {photos.map((_, k) => (
                <button
                  key={k}
                  aria-label={`Photo ${k + 1}`}
                  onClick={() => setPhotoIdx(k)}
                  style={{
                    width: k === photoIdx ? "18px" : "6px",
                    height: "6px", borderRadius: "3px",
                    background: k === photoIdx ? "#2EC4A5" : "rgba(255,255,255,0.7)",
                    border: "none", cursor: "pointer", padding: 0, transition: "width 0.2s",
                  }}
                />
              ))}
            </div>
          )}

          {/* Top-right buttons: close + share — z-index 5 pour passer au-dessus des zones nav */}
          <div style={{ position: "absolute", top: "14px", right: "14px", display: "flex", gap: "8px", zIndex: 5 }}>
            <button
              onClick={handleShare}
              style={{
                width: "40px", height: "40px", borderRadius: "50%",
                background: "rgba(255,255,255,0.92)",
                border: "none", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "16px", color: "#1B2D4B",
                boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
              }}
              title={copied ? "Copié !" : "Partager"}
              aria-label={copied ? "Lien copié" : "Partager"}
            >
              {copied ? "✓" : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>
              )}
            </button>
            <button
              onClick={onClose}
              aria-label="Fermer"
              autoFocus
              style={{
                width: "40px", height: "40px", borderRadius: "50%",
                background: "rgba(255,255,255,0.92)",
                border: "none", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "18px", color: "#1B2D4B",
                boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
              }}
            >×</button>
          </div>

          {/* Badges */}
          <div style={{ position: "absolute", top: "14px", left: "14px", display: "flex", gap: "6px" }}>
            {/* Badge source */}
            {hotel.source && SOURCE_META[hotel.source as keyof typeof SOURCE_META] && (
              <span style={{
                background: SOURCE_META[hotel.source as keyof typeof SOURCE_META].color,
                color: "#fff", fontSize: "11px", fontWeight: 700,
                padding: "4px 10px", borderRadius: "20px",
              }}>
                {SOURCE_META[hotel.source as keyof typeof SOURCE_META].label}
              </span>
            )}
            {hotel.hasEVCharger && (
              <span style={{
                background: "#06D6A0", color: "#fff",
                fontSize: "11px", fontWeight: 700,
                padding: "4px 10px", borderRadius: "20px",
              }}>⚡ Borne EV</span>
            )}
          </div>

          {/* Price bubble */}
          {hotel.pricePerNight && (
            <div style={{
              position: "absolute", bottom: "14px", right: "14px",
              background: "rgba(255,255,255,0.96)", borderRadius: "12px",
              padding: "6px 12px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            }}>
              <span style={{ fontSize: "20px", fontWeight: 800, color: "#1B2D4B" }}>
                {hotel.pricePerNight} €
              </span>
              <span style={{ fontSize: "12px", color: "#6B7280" }}> /nuit</span>
            </div>
          )}
        </div>

        {/* ── CONTENT ── */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px" }}>

          {/* Name + city */}
          <div style={{
            fontSize: "22px", fontWeight: 800, color: "#1B2D4B",
            fontFamily: "var(--font-nunito), sans-serif", marginBottom: "4px",
          }}>
            {hotel.name}
          </div>
          <div style={{ fontSize: "14px", color: "#6B7280", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span>📍 {[hotel.address, hotel.city].filter(Boolean).join(", ") || "Commune non précisée"}</span>
            {hotel.rating && (
              <span style={{
                background: "#FFF8E1", borderRadius: "8px",
                padding: "2px 8px", fontSize: "13px", fontWeight: 700, color: "#F59E0B",
              }}>
                ★ {hotel.rating}
              </span>
            )}
          </div>

          {/* Info cards */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "16px" }}>
            <div style={{
              background: "#F8F7F4", borderRadius: "14px", padding: "14px",
              display: "flex", flexDirection: "column", gap: "4px",
            }}>
              <span style={{ fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>Détour</span>
              <span style={{ fontSize: "18px", fontWeight: 800, color: "#2D4A70" }}>
                {hotel.detourMinutes === null ? "Non connu" : hotel.detourMinutes === 0 ? "Sur la route" : `env. +${hotel.detourMinutes} min`}
              </span>
            </div>

            {/* Check-in */}
            {hotel.checkinDeadline && (
            <div style={{
              background: hotel.checkinDeadline ? (isLate ? "rgba(240,210,100,0.15)" : "#F8F7F4") : "#F8F7F4",
              borderRadius: "14px", padding: "14px",
              border: isLate ? "1px solid rgba(240,210,100,0.5)" : "none",
              display: "flex", flexDirection: "column", gap: "4px",
            }}>
              <span style={{ fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>
                Check-in max
              </span>
              {hotel.checkinDeadline ? (
                <>
                  <span style={{ fontSize: "18px", fontWeight: 800, color: isLate ? "#D97706" : "#1B2D4B" }}>
                    {hotel.checkinDeadline}
                  </span>
                  {estimatedArrival && (
                    <span style={{ fontSize: "11px", color: isLate ? "#D97706" : "#06D6A0", fontWeight: 600 }}>
                      {isLate ? "⚠️" : "✓"} Arrivée ~{estimatedArrival}
                    </span>
                  )}
                </>
              ) : (
                <span style={{ fontSize: "13px", color: "#9CA3AF", fontStyle: "italic" }}>Non communiqué</span>
              )}
            </div>
            )}

            {hotel.hasEVCharger && (
              <div style={{ background: "rgba(6,214,160,0.08)", borderRadius: "14px", padding: "14px", display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>Borne électrique</span>
                <span style={{ fontSize: "18px", fontWeight: 800, color: "#187A66" }}>✓ Disponible</span>
              </div>
            )}

            {/* Date de nuit */}
            {departureDate && (
              <div style={{
                background: "#F0F7FF", borderRadius: "14px", padding: "14px",
                display: "flex", flexDirection: "column", gap: "4px",
              }}>
                <span style={{ fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px" }}>Nuit du</span>
                <span style={{ fontSize: "15px", fontWeight: 800, color: "#1B2D4B" }}>
                  {new Date(departureDate + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                </span>
              </div>
            )}
          </div>

          {/* CTA Booking */}
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
              width: "100%", padding: "16px",
              background: "#2EC4A5", color: "#FFFFFF",
              borderRadius: "16px", border: "none",
              fontSize: "15px", fontWeight: 800,
              textDecoration: "none",
              fontFamily: "var(--font-nunito), sans-serif",
              boxShadow: "0 4px 16px rgba(46,196,165,0.35)",
              transition: "all 0.15s",
              boxSizing: "border-box",
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = "#22A88C")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.background = "#2EC4A5")}
          >
            {departureDate
              ? `Voir sur ${ctaSource} – ${new Date(departureDate + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} →`
              : `Voir sur ${ctaSource} →`}
          </a>
        </div>
      </div>
    </>
  );
}
