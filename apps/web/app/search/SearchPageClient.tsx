"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import nextDynamic from "next/dynamic";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import Logo from "@/components/Logo";
import HotelCard from "@/components/HotelCard";
import { Filters, DEFAULT_FILTERS } from "@/components/FilterBar";
import FilterModal from "@/components/FilterModal";
import StopTimeline from "@/components/StopTimeline";
import HotelDetailOverlay from "@/components/HotelDetailOverlay";
import SpotlightTutorial from "@/components/SpotlightTutorial";
import { Hotel } from "@/lib/amadeus";
import { estimateDetourMinutes, pointAtPct } from "@/lib/route-utils";
import { todayISO } from "@/lib/dates";

const MapView = nextDynamic(() => import("@/components/MapView"), { ssr: false });

interface Place { name: string; lat: number; lng: number; }

function getNowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function CarLoader({ label = "Recherche en cours…" }: { label?: string }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "48px 24px", gap: "20px",
    }}>
      <style>{`
        @keyframes kw-car-drive {
          0%   { transform: translateX(-60px); opacity: 0; }
          12%  { opacity: 1; }
          78%  { opacity: 1; }
          92%  { opacity: 0; transform: translateX(calc(100% + 60px)); }
          100% { transform: translateX(-60px); opacity: 0; }
        }
        @keyframes kw-wheel {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes kw-road-dash {
          from { stroke-dashoffset: 0; }
          to   { stroke-dashoffset: -32; }
        }
        @keyframes kw-exhaust {
          0%   { opacity: 0.7; transform: translateX(0) scale(1); }
          100% { opacity: 0; transform: translateX(-18px) scale(1.8); }
        }
        @keyframes kw-loader-dots {
          0%, 80%, 100% { opacity: 0.25; }
          40%            { opacity: 1; }
        }
      `}</style>

      {/* Scène */}
      <div style={{ position: "relative", width: "220px", height: "72px", overflow: "hidden" }}>

        {/* Route */}
        <svg width="220" height="20" viewBox="0 0 220 20" style={{ position: "absolute", bottom: 0, left: 0 }}>
          {/* Asphalte */}
          <rect x="0" y="8" width="220" height="12" rx="4" fill="#E2E8F0"/>
          {/* Tirets centraux animés */}
          <line x1="0" y1="14" x2="220" y2="14"
            stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round"
            strokeDasharray="16 16"
            style={{ animation: "kw-road-dash 0.5s linear infinite" }}
          />
        </svg>

        {/* Voiture animée */}
        <div style={{
          position: "absolute", bottom: "10px", left: 0,
          animation: "kw-car-drive 1.8s cubic-bezier(0.4,0,0.2,1) infinite",
        }}>
          {/* Fumée arrière (gauche = arrière de la voiture) */}
          {[0, 1, 2].map((i) => (
            <div key={i} style={{
              position: "absolute",
              left: "-4px", bottom: "14px",
              width: i === 0 ? "6px" : i === 1 ? "5px" : "4px",
              height: i === 0 ? "6px" : i === 1 ? "5px" : "4px",
              borderRadius: "50%",
              background: "rgba(148,163,184,0.55)",
              animation: `kw-exhaust ${0.55 + i * 0.18}s ease-out ${i * 0.14}s infinite`,
            }} />
          ))}

          {/* SVG voiture orientée → droite
              Avant (droite) : capot bas et plat, phare rond
              Arrière (gauche) : custode verticale, feu rouge
              Habitacle : parebrise avant incliné vers la droite/avant */}
          <svg width="80" height="36" viewBox="0 0 80 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Carrosserie basse */}
            <path d="M6 20 Q6 18 8 18 L72 18 Q76 18 76 22 L76 30 Q76 32 74 32 L8 32 Q6 32 6 30 Z" fill="#22A88C"/>
            {/* Habitacle —
                Arrière (gauche) vertical : de x=16,y=18 monte à x=20,y=7
                Toit plat de x=20 à x=52
                Parebrise avant (droite) incliné vers l'avant : de x=52,y=7 descend à x=64,y=18 */}
            <path d="M16 18 L22 7 L52 7 L64 18 Z" fill="#2EC4A5"/>
            {/* Vitre arrière (gauche, petite) */}
            <path d="M18 17 L23 8 L30 8 L30 17 Z" fill="rgba(255,255,255,0.28)"/>
            {/* Vitre avant (droite, grande) */}
            <path d="M32 17 L32 8 L51 8 L62 17 Z" fill="rgba(255,255,255,0.38)"/>
            {/* Montant central */}
            <line x1="31" y1="7" x2="31" y2="18" stroke="rgba(0,0,0,0.15)" strokeWidth="1.5"/>
            {/* Custode arrière ombre */}
            <path d="M16 18 L22 7" stroke="rgba(0,0,0,0.12)" strokeWidth="1.5" strokeLinecap="round"/>
            {/* Phare avant (droite) */}
            <ellipse cx="73" cy="23" rx="3" ry="2.2" fill="rgba(255,240,160,0.95)"/>
            <ellipse cx="73" cy="23" rx="1.6" ry="1.1" fill="#fff"/>
            {/* Feu arrière (gauche) */}
            <rect x="4" y="22" width="4" height="5" rx="1.5" fill="rgba(200,30,30,0.85)"/>
            {/* Roue avant (droite, x≈58) */}
            <g style={{ transformOrigin: "59px 32px", animation: "kw-wheel 0.35s linear infinite" }}>
              <circle cx="59" cy="32" r="7" fill="#1B2D4B"/>
              <circle cx="59" cy="32" r="4.5" fill="#374151"/>
              <circle cx="59" cy="32" r="2" fill="#6B7280"/>
              <line x1="59" y1="26.5" x2="59" y2="37.5" stroke="#9CA3AF" strokeWidth="1.2"/>
              <line x1="53.5" y1="32" x2="64.5" y2="32" stroke="#9CA3AF" strokeWidth="1.2"/>
            </g>
            {/* Roue arrière (gauche, x≈21) */}
            <g style={{ transformOrigin: "21px 32px", animation: "kw-wheel 0.35s linear infinite" }}>
              <circle cx="21" cy="32" r="7" fill="#1B2D4B"/>
              <circle cx="21" cy="32" r="4.5" fill="#374151"/>
              <circle cx="21" cy="32" r="2" fill="#6B7280"/>
              <line x1="21" y1="26.5" x2="21" y2="37.5" stroke="#9CA3AF" strokeWidth="1.2"/>
              <line x1="15.5" y1="32" x2="26.5" y2="32" stroke="#9CA3AF" strokeWidth="1.2"/>
            </g>
          </svg>
        </div>
      </div>

      {/* Label */}
      <div style={{ fontSize: "13px", fontWeight: 600, color: "#6B7280" }}>
        {label}
      </div>
    </div>
  );
}

function activeFilterCount(f: Filters): number {
  let n = 0;
  if (f.maxPrice !== null) n++;
  if (f.maxDetourMin !== null) n++;
  if (f.minRating !== null) n++;
  if (f.sortBy !== "default") n++;
  if (f.sources.length < DEFAULT_FILTERS.sources.length) n++;
  return n;
}

export default function SearchPageClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [splitPct, setSplitPct] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const handleDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    function onMouseMove(ev: MouseEvent) {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(75, Math.max(25, pct)));
    }
    function onMouseUp() {
      isDragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    }
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }, []);

  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);
  const [route, setRoute] = useState<{ type: string; coordinates: [number, number][] } | null>(null);
  const [routeDurationSec, setRouteDurationSec] = useState<number>(0);
  const [waypoints, setWaypoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(false);       // chargement itinéraire
  const [hotelLoading, setHotelLoading] = useState(false); // chargement hôtels
  const [hotelMessage, setHotelMessage] = useState<string | null>(null); // aucun hôtel ou limite atteinte
  const [selectedHotel, setSelectedHotel] = useState<string | null>(null);
  const [hoveredHotel, setHoveredHotel] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [departureTime, setDepartureTime] = useState<string>(getNowHHMM());
  const [departureDate, setDepartureDate] = useState<string>(() => {
    const today = todayISO();
    const asked = searchParams.get("date");
    // Vieux lien partagé : une date passée devient aujourd'hui
    return asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked > today ? asked : today;
  });
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [expandedHotelId, setExpandedHotelId] = useState<string | null>(null);
  // Point d'étape : position sur la route (0–100), null avant le premier chargement
  const [stopPct, setStopPct] = useState<number | null>(null);
  const [flyToStop, setFlyToStop] = useState<{ lat: number; lng: number } | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false); // téléphone : barre de recherche dépliée
  const [mapLarge, setMapLarge] = useState(false);     // téléphone : carte agrandie
  const [tutorialReady, setTutorialReady] = useState(false);
  const hotelRequest = useRef(0);
  const routeRequest = useRef(0);

  function getTimeAtPct(pct: number): string {
    return addMinutes(departureTime, Math.round((pct / 100) * routeDurationMin));
  }

  /** Heure d'arrivée à l'hôtel : l'étape, plus l'aller du détour */
  function getArrival(hotel: Hotel): string | null {
    if (stopPct === null) return null;
    return addMinutes(getTimeAtPct(stopPct), Math.round((hotel.detourMinutes ?? 0) / 2));
  }

  useEffect(() => {
    const fromName = searchParams.get("fromName");
    const fromLat = searchParams.get("fromLat");
    const fromLng = searchParams.get("fromLng");
    const toName = searchParams.get("toName");
    const toLat = searchParams.get("toLat");
    const toLng = searchParams.get("toLng");
    if (fromName && fromLat && fromLng && toName && toLat && toLng) {
      const org = { name: fromName, lat: parseFloat(fromLat), lng: parseFloat(fromLng) };
      const dest = { name: toName, lat: parseFloat(toLat), lng: parseFloat(toLng) };
      setOrigin(org);
      setDestination(dest);
      runSearch(org, dest);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredHotels = useMemo(() => {
    let list = [...hotels];
    // Filtre sources
    if (filters.sources.length < 3)
      list = list.filter((h) => filters.sources.includes(h.source as any) || h.source === "osm");
    if (filters.maxPrice !== null)
      list = list.filter((h) => h.pricePerNight !== null && h.pricePerNight <= filters.maxPrice!);
    if (filters.maxDetourMin !== null)
      list = list.filter((h) => h.detourMinutes !== null && h.detourMinutes <= filters.maxDetourMin!);
    if (filters.minRating !== null)
      list = list.filter((h) => h.rating !== null && h.rating >= filters.minRating!);
    if (filters.accommodationType !== null)
      list = list.filter((h) => h.accommodationType === filters.accommodationType);
    if (filters.sortBy === "price_asc")
      list.sort((a, b) => (a.pricePerNight ?? 999) - (b.pricePerNight ?? 999));
    else if (filters.sortBy === "rating_desc")
      list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    else if (filters.sortBy === "detour_asc")
      list.sort((a, b) => (a.detourMinutes ?? 999) - (b.detourMinutes ?? 999));
    return list;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels, filters]);

  function openHotel(id: string) {
    setSelectedHotel(id);
    setExpandedHotelId(id);
  }

  function moveStop(pct: number) {
    setStopPct(pct);
    setHasInteracted(true);
    fetchHotelsAt(pct, waypoints);
  }

  /** Les prix dépendent de la nuit : on relance la recherche */
  function changeDate(date: string) {
    if (!date || date < todayISO() || date === departureDate) return;
    setDepartureDate(date);
    const params = new URLSearchParams(searchParams.toString());
    params.set("date", date);
    router.replace(`/search?${params.toString()}`, { scroll: false });
    if (stopPct !== null) fetchHotelsAt(stopPct, waypoints, route?.coordinates, false, date);
  }

  /** Fetch hôtels autour d'un point précis de la route */
  async function fetchHotelsAt(
    pct: number,
    wpts: Array<{ lat: number; lng: number }>,
    line = route?.coordinates ?? [],
    zoomToStop = true,
    date = departureDate,
  ) {
    if (!wpts.length) return;
    // Étape déplacée ou trajet changé entre-temps : la réponse en retard est ignorée
    const request = ++hotelRequest.current;
    const idx = Math.min(wpts.length - 1, Math.floor((pct / 100) * wpts.length));
    // Point exact du repère ; les waypoints sont espacés de 50 km
    const stopPoint = line.length > 1 ? pointAtPct(line, pct) : wpts[idx];
    setFlyToStop(null); // reset pour que le prochain résultat retrigger l'effet
    setHotelLoading(true);
    setHotelMessage(null);
    setHotels([]);
    setSelectedHotel(null);
    try {
      const res = await fetch("/api/hotels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stopPoint, stopPct: pct, departureDate: date }),
      });
      if (res.ok) {
        const found: Hotel[] = await res.json();
        if (request !== hotelRequest.current) return;
        setHotels(found.map((h) => h.precision === "unknown" || !line.length
          ? h
          : { ...h, detourMinutes: estimateDetourMinutes(h.lat, h.lng, line) }));
        if (!found.length) setHotelMessage("Aucun hôtel trouvé ici. Essayez une autre étape sur la route.");
        setTutorialReady(true);
        if (zoomToStop) setFlyToStop({ lat: stopPoint.lat, lng: stopPoint.lng });
      } else if (request === hotelRequest.current) {
        setHotelMessage(res.status === 429
          ? "Beaucoup de recherches en peu de temps. Réessayez un peu plus tard."
          : "La recherche n'a pas abouti. Réessayez dans un instant.");
      }
    } catch (err) {
      console.error(err);
      if (request === hotelRequest.current) setHotelMessage("La recherche n'a pas abouti. Vérifiez votre connexion et réessayez.");
    } finally {
      if (request === hotelRequest.current) setHotelLoading(false);
    }
  }

  async function runSearch(org: Place, dest: Place, date = departureDate) {
    const request = ++routeRequest.current;
    hotelRequest.current++;
    setHotelLoading(false);
    setLoading(true);
    setHotelMessage(null);
    setHotels([]);
    setWaypoints([]);
    setSelectedHotel(null);
    setRoute(null);
    setRouteDurationSec(0);
    setStopPct(null);
    setFilters(DEFAULT_FILTERS);
    try {
      const dirRes = await fetch("/api/directions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: org, destination: dest }),
      });
      if (request !== routeRequest.current) return;
      if (!dirRes.ok) {
        setHotelMessage(dirRes.status === 404
          ? "Aucune route trouvée entre ces deux lieux. Essayez un autre départ ou une autre arrivée."
          : "L'itinéraire n'a pas pu être calculé. Réessayez dans un instant.");
        setLoading(false);
        return;
      }
      const dirData = await dirRes.json();
      if (request !== routeRequest.current) return;
      setRoute(dirData.geometry);
      setRouteDurationSec(dirData.duration ?? 0);
      const wpts: Array<{ lat: number; lng: number }> = dirData.waypoints ?? [];
      setWaypoints(wpts);
      setLoading(false);
      setHasInteracted(false);
      // Première étape proposée à mi-parcours, la carte garde la vue du trajet entier
      if (wpts.length) {
        setStopPct(50);
        fetchHotelsAt(50, wpts, dirData.geometry.coordinates, false, date);
      }
    } catch (err) {
      console.error(err);
      if (request !== routeRequest.current) return;
      setHotelMessage("L'itinéraire n'a pas pu être calculé. Vérifiez votre connexion et réessayez.");
      setLoading(false);
    }
  }

  function handleSearch(org: Place, dest: Place, date?: string) {
    setOrigin(org);
    setDestination(dest);
    if (date) setDepartureDate(date);
    setTutorialReady(false);
    setSearchOpen(false);
    const params = new URLSearchParams({
      fromName: org.name, fromLat: String(org.lat), fromLng: String(org.lng),
      toName: dest.name, toLat: String(dest.lat), toLng: String(dest.lng),
      date: date ?? departureDate,
    });
    router.replace(`/search?${params.toString()}`);
    runSearch(org, dest, date);
  }

  const routeDurationMin = Math.round(routeDurationSec / 60);
  const activeFilters = activeFilterCount(filters);

  return (
    <>
    <div ref={containerRef} className="kw-split" data-map={mapLarge ? "large" : undefined} style={{
      display: "flex", height: "100dvh", width: "100%", overflow: "hidden",
      background: "#F8F7F4",
      position: "relative",
    }}>


      {/* ── PANNEAU HÔTELS — gauche ── */}
      <div className="kw-panel" style={{
        width: `${splitPct}%`,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "visible",
        background: "transparent",
        position: "relative", zIndex: 1,
      }}>

        {/* Header : logo + search + filtres */}
        <div className="kw-panel-header" style={{
          padding: "8px 20px",
          background: "#FFFFFF",
          borderBottom: "1px solid rgba(0,0,0,0.07)",
          flexShrink: 0,
          display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px",
          position: "relative",
          overflow: "visible",
        }}>
          {/* Gradient top border */}
          <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: "linear-gradient(90deg, #2EC4A5, #72D6BE, #2D4A70)" }} />


          <Link href="/" className="kw-panel-logo" aria-label="Kipway, retour à l'accueil" style={{ textDecoration: "none", flexShrink: 0, position: "relative", zIndex: 3 }}>
            <Logo size={48} />
          </Link>

          {/* Téléphone : trajet résumé, la barre s'ouvre au toucher */}
          {origin && destination && (
            <button type="button" className="kw-trip" aria-expanded={searchOpen} onClick={() => setSearchOpen((o) => !o)}>
              <span>
                <strong>{origin.name.split(",")[0]} → {destination.name.split(",")[0]}</strong>
                <small>Nuit du {new Date(departureDate + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" })}</small>
              </span>
              <em>{searchOpen ? "Fermer" : "Modifier"}</em>
            </button>
          )}

          {/* z-index: 2 → l'input est AU-DESSUS du ruban mais le ruban passe derrière */}
          <div className="kw-search-box" data-collapsed={origin && destination && !searchOpen ? "" : undefined} style={{ flex: "1 1 300px", minWidth: 0, position: "relative", zIndex: 2 }}>
            <SearchBar onSearch={handleSearch} loading={loading} compact trip={{ origin, destination, date: departureDate }} />
          </div>

        </div>

        {/* ── BANDE ROUTE + FILTRES RAPIDES ── */}
        {routeDurationMin > 0 && (
          <div className="kw-band" style={{
            padding: "14px 20px 14px",
            background: "rgba(255,255,255,0.82)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderBottom: "1px solid rgba(0,0,0,0.07)",
            flexShrink: 0,
          }}>
            {/* Label section — hiérarchie principale */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "7px", flexShrink: 0 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2EC4A5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12h18M12 3l9 9-9 9"/>
                </svg>
                <span style={{ fontSize: "13px", fontWeight: 800, color: "#1B2D4B", letterSpacing: "0.01em", fontFamily: "var(--font-nunito), sans-serif" }}>
                  Votre étape
                </span>
              </div>

              {/* Hint — jusqu'au premier déplacement */}
              {!hasInteracted && (
                <span style={{ fontSize: "12px", fontWeight: 600, color: "#187A66", lineHeight: 1.3, textAlign: "right" }}>
                  ↔ Glissez le point pour la déplacer
                </span>
              )}

            </div>

            {/* ── Timeline départ → durée → arrivée ── */}
            <div style={{
              background: "rgba(255,255,255,0.55)",
              backdropFilter: "blur(40px)",
              WebkitBackdropFilter: "blur(40px)",
              borderRadius: "18px",
              padding: "16px 20px 14px",
              marginBottom: "12px",
              border: "1px solid rgba(46,196,165,0.12)",
              boxShadow: "0 6px 24px rgba(0,0,0,0.05), inset 0 1px 0 rgba(255,255,255,0.8)",
            }}>
              <div className="kw-times" style={{ display: "flex", alignItems: "center", gap: "0" }}>

                {/* Départ */}
                <div style={{ display: "flex", flexDirection: "column", minWidth: "90px" }}>
                  {origin && (
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#6B7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "130px", marginBottom: "1px" }}>
                      {origin.name.split(",")[0]}
                    </span>
                  )}
                  <input
                    type="time"
                    value={departureTime}
                    aria-label="Heure de départ"
                    onChange={(e) => { if (e.target.value) setDepartureTime(e.target.value); }}
                    style={{
                      border: "none", background: "transparent", padding: 0,
                      fontSize: "24px", fontWeight: 800, color: "#1B2D4B",
                      outline: "none", cursor: "pointer", lineHeight: 1,
                      fontFamily: "var(--font-nunito), sans-serif",
                      width: "108px", marginBottom: "2px",
                    }}
                  />
                  {/* Date — badge visible cliquable */}
                  <div style={{ display: "flex", alignItems: "center", gap: "4px", position: "relative" }}>
                    <span style={{
                      fontSize: "12px", fontWeight: 700, color: "#187A66",
                      background: "rgba(46,196,165,0.10)",
                      border: "1px solid rgba(46,196,165,0.25)",
                      borderRadius: "6px", padding: "2px 7px",
                      whiteSpace: "nowrap",
                    }}>
                      {new Date(departureDate + "T00:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}
                    </span>
                    <input
                      type="date"
                      className="kw-date-cover"
                      aria-label="Date de la nuit"
                      value={departureDate}
                      min={todayISO()}
                      onClick={(e) => e.currentTarget.showPicker?.()}
                      onChange={(e) => changeDate(e.target.value)}
                    />
                  </div>
                </div>

                {/* Ligne interactive */}
                <div className="kw-line" style={{ flex: 1, margin: "0 18px" }}>
                  {/* Durée centrée */}
                  <div className="kw-duration" style={{ textAlign: "center", fontSize: "11px", color: "#6B7280", fontWeight: 600, marginBottom: "10px" }}>
                    {routeDurationMin >= 60
                      ? `${Math.floor(routeDurationMin / 60)}h${String(routeDurationMin % 60).padStart(2, "0")}`
                      : `${routeDurationMin} min`}
                  </div>

                  <StopTimeline
                    pct={stopPct}
                    loading={hotelLoading}
                    coordinates={route?.coordinates ?? []}
                    timeAt={getTimeAtPct}
                    onMove={setStopPct}
                    onCommit={moveStop}
                  />
                </div>

                {/* Arrivée */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  {destination && (
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "#6B7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "130px", textAlign: "right", marginBottom: "1px" }}>
                      {destination.name.split(",")[0]}
                    </span>
                  )}
                  <span style={{ fontSize: "24px", fontWeight: 800, color: "#2EC4A5", lineHeight: 1, fontFamily: "var(--font-nunito), sans-serif", marginBottom: "2px" }}>
                    {addMinutes(departureTime, routeDurationMin)}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: 600, color: "#6B7280", letterSpacing: "0.5px" }}>arrivée estimée</span>
                </div>
              </div>

            </div>

            {/* Filtres rapides — 3 pills + bouton Filtres */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
              {([
                {
                  key: "nodetour",
                  emoji: "🛣",
                  label: "Sur la route",
                  sublabel: "5 min de détour max",
                  active: filters.maxDetourMin === 5,
                  toggle: () => setFilters((f) => ({ ...f, maxDetourMin: f.maxDetourMin === 5 ? null : 5 })),
                },
              ]).map((item) => (
                <button
                  key={item.key}
                  onClick={item.toggle}
                  aria-pressed={item.active}
                  style={{
                    display: "inline-flex", flexDirection: "column", alignItems: "flex-start",
                    gap: "2px",
                    padding: "10px 20px 10px 16px", borderRadius: "20px",
                    border: item.active ? "1.5px solid #2EC4A5" : "1.5px solid rgba(0,0,0,0.10)",
                    background: item.active
                      ? "linear-gradient(135deg, #2EC4A5 0%, #72D6BE 100%)"
                      : "rgba(255,255,255,0.80)",
                    backdropFilter: "blur(12px)",
                    WebkitBackdropFilter: "blur(12px)",
                    color: item.active ? "#FFFFFF" : "#374151",
                    cursor: "pointer",
                    transition: "all 0.18s",
                    whiteSpace: "nowrap",
                    boxShadow: item.active
                      ? "0 4px 12px rgba(46,196,165,0.30)"
                      : "0 1px 4px rgba(0,0,0,0.07)",
                    textAlign: "left",
                  }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 700, display: "flex", alignItems: "center", gap: "5px" }}>
                    <span style={{ fontSize: "11px" }}>{item.emoji}</span>
                    {item.label}
                  </span>
                  <span style={{
                    fontSize: "10px", fontWeight: 500,
                    color: item.active ? "rgba(255,255,255,0.80)" : "#6B7280",
                    lineHeight: 1,
                  }}>
                    {item.sublabel}
                  </span>
                </button>
              ))}

              {/* Séparateur vertical */}
              <div style={{ width: "1px", height: "36px", background: "rgba(0,0,0,0.10)", flexShrink: 0 }} />

              {/* Bouton Filtres avancés */}
              {hotels.length > 0 && (
                <button
                  onClick={() => setFilterModalOpen(true)}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    padding: "10px 18px", borderRadius: "20px",
                    border: activeFilters > 0 ? "1.5px solid #2EC4A5" : "1.5px solid rgba(0,0,0,0.10)",
                    background: activeFilters > 0 ? "#2EC4A5" : "rgba(255,255,255,0.80)",
                    backdropFilter: "blur(12px)",
                    WebkitBackdropFilter: "blur(12px)",
                    color: activeFilters > 0 ? "#FFFFFF" : "#374151",
                    fontSize: "13px", fontWeight: 700, cursor: "pointer",
                    transition: "all 0.18s",
                    whiteSpace: "nowrap",
                    boxShadow: activeFilters > 0 ? "0 4px 12px rgba(46,196,165,0.30)" : "0 1px 4px rgba(0,0,0,0.07)",
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="4" y1="6" x2="20" y2="6" />
                    <line x1="8" y1="12" x2="20" y2="12" />
                    <line x1="12" y1="18" x2="20" y2="18" />
                    <circle cx="4" cy="12" r="2" fill="currentColor" stroke="none" />
                    <circle cx="8" cy="18" r="2" fill="currentColor" stroke="none" />
                  </svg>
                  Filtres
                  {activeFilters > 0 && (
                    <span style={{
                      background: "rgba(255,255,255,0.30)", color: "#fff",
                      borderRadius: "50%", width: "18px", height: "18px",
                      display: "inline-flex", alignItems: "center", justifyContent: "center",
                      fontSize: "10px", fontWeight: 700,
                    }}>
                      {activeFilters}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* En-tête résultats + tag filtres actifs */}
        <div style={{
          padding: "14px 16px 8px", flexShrink: 0,
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          {!hotelLoading && hotels.length > 0 ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <p style={{ fontSize: "15px", fontWeight: 700, color: "#1B2D4B", fontFamily: "var(--font-nunito)", margin: 0 }}>
              <span style={{ color: "#2EC4A5", fontSize: "20px", fontWeight: 900 }}>{filteredHotels.length}</span>{" "}
              hôtel{filteredHotels.length !== 1 ? "s" : ""}{stopPct !== null ? ` autour de ${getTimeAtPct(stopPct)}` : ""}
              {filteredHotels.length < hotels.length && (
                <span style={{ fontSize: "12px", color: "#6B7280", fontWeight: 400 }}>
                  {" "}(sur {hotels.length})
                </span>
              )}
              <span style={{ display: "block", fontSize: "12px", color: "#6B7280", fontWeight: 500, fontFamily: "var(--font-inter)" }}>
                Prix pour 1 adulte, 1 nuit
              </span>
            </p>
            </div>
          ) : null}
        </div>

        {/* Grille */}
        <div className="scroll-stable kw-list" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "0 16px 20px", minWidth: 0 }}>
          {hotelLoading ? (
            <CarLoader label="Recherche des hôtels" />
          ) : loading ? (
            <CarLoader label="Calcul de l'itinéraire" />
          ) : hotelMessage || !origin ? (
            <p role="status" style={{ padding: "64px 16px", textAlign: "center", fontSize: "14px", fontWeight: 600, color: "#1B2D4B" }}>
              {hotelMessage ?? "Entrez un départ et une arrivée pour voir les hôtels sur votre route."}
            </p>
          ) : filteredHotels.length === 0 && hotels.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "200px", color: "#6B7280", textAlign: "center" }}>
              <div style={{ fontSize: "36px", marginBottom: "12px" }}>🔍</div>
              <p style={{ fontSize: "14px", fontWeight: 600, color: "#1B2D4B", marginBottom: "6px" }}>Aucun résultat</p>
              <button type="button" className="kw-link" onClick={() => setFilters(DEFAULT_FILTERS)}>Effacer les filtres</button>
            </div>
          ) : (
            <div data-tutorial="hotels" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 160px), 1fr))", gap: "12px" }}>
              {filteredHotels.map((hotel) => {
                return (
                  <div key={hotel.id}>
                    <div
                      onMouseEnter={() => setHoveredHotel(hotel.id)}
                      onMouseLeave={() => setHoveredHotel(null)}
                    >
                      <HotelCard
                        hotel={hotel}
                        selected={selectedHotel === hotel.id}
                        onSelect={openHotel}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── DIVISEUR DRAGGABLE ── */}
      <div
        onMouseDown={handleDividerMouseDown}
        className="kw-divider"
        style={{
          width: "14px", flexShrink: 0,
          cursor: "col-resize",
          display: "flex", alignItems: "center", justifyContent: "center",
          background: "transparent", zIndex: 10, position: "relative",
        }}
      >
        <div
          style={{
            width: "5px", height: "52px", borderRadius: "4px",
            background: "#d1d5db",
            display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", gap: "3px",
            transition: "background 0.15s",
          }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLDivElement).style.background = "#2EC4A5")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLDivElement).style.background = "#d1d5db")}
        >
          <span style={{ fontSize: "7px", color: "#fff", lineHeight: 1, marginLeft: "-1px" }}>◀</span>
          <span style={{ fontSize: "7px", color: "#fff", lineHeight: 1, marginLeft: "1px" }}>▶</span>
        </div>
      </div>

      {/* ── CARTE — droite ── */}
      <div data-tutorial="map" className="kw-map" style={{ flex: 1, position: "relative", minWidth: 0 }}>
        <MapView
          route={route}
          hotels={filteredHotels}
          origin={origin}
          destination={destination}
          selectedHotelId={selectedHotel}
          hoveredHotelId={hoveredHotel}
          onSelectHotel={setSelectedHotel}
          onExpandHotel={openHotel}
          stopPct={stopPct}
          waypoints={waypoints}
          onRouteClick={moveStop}
          getTimeAtPct={getTimeAtPct}
          flyToStop={flyToStop}
        />
        <button type="button" className="kw-map-toggle" aria-pressed={mapLarge} onClick={() => setMapLarge((l) => !l)}>
          {mapLarge ? "Réduire la carte" : "Agrandir la carte"}
        </button>
      </div>

      {/* ── MODALE FILTRES ── */}
      <FilterModal
        isOpen={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        filters={filters}
        onChange={setFilters}
        hotels={hotels}
        filteredCount={filteredHotels.length}
      />

      {/* ── OVERLAY DÉTAIL HÔTEL ── */}
      {expandedHotelId && (() => {
        const h = hotels.find((x) => x.id === expandedHotelId);
        return h ? (
          <HotelDetailOverlay
            hotel={h}
            estimatedArrival={getArrival(h)}
            departureDate={departureDate}
            onClose={() => setExpandedHotelId(null)}
          />
        ) : null;
      })()}
    </div>

    {/* ── TUTORIEL PREMIÈRE VISITE ── */}
    <SpotlightTutorial ready={tutorialReady} />
    </>
  );
}
