"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Hotel } from "@/lib/amadeus";
import { detourLabel, pointAtPct } from "@/lib/route-utils";

const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_API_KEY ?? "";
const MAP_STYLE = `https://api.maptiler.com/maps/019e69f3-cd46-753f-a7c4-d5924682d95e/style.json?key=${MAPTILER_KEY}`;

/** Noms et adresses viennent d'API externes : jamais de HTML brut */
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Repère d'une commune : hôtels dont seule la ville est connue */
function townLabel(hotels: Hotel[]): string {
  const prices = hotels.flatMap((h) => h.pricePerNight ?? []);
  if (!prices.length) return hotels.length > 1 ? `${hotels.length} hôtels` : "Hôtel";
  const from = `${Math.min(...prices)} €`;
  return hotels.length > 1 ? `${hotels.length} dès ${from}` : from;
}

/** Liste cliquable des hôtels d'une commune */
function createTownPopup(hotels: Hotel[], onOpen: (id: string) => void): HTMLElement {
  const box = document.createElement("div");
  box.style.cssText = "width:250px;max-width:calc(100vw - 60px);overflow-y:auto;background:#fff;border-radius:18px;padding:14px;font-family:system-ui,sans-serif";
  const title = document.createElement("div");
  title.textContent = hotels[0].city;
  title.style.cssText = "font-weight:800;font-size:14px;color:#1B2D4B";
  const note = document.createElement("div");
  note.textContent = "Emplacement exact sur la fiche de l'hôtel";
  note.style.cssText = "font-size:11px;color:#6B7280;margin:2px 0 8px";
  box.append(title, note);
  for (const hotel of hotels) {
    const row = document.createElement("button");
    row.style.cssText = "display:flex;justify-content:space-between;gap:10px;width:100%;padding:10px 0;border:none;border-top:1px solid #F3F4F6;background:none;cursor:pointer;text-align:left;font-size:13px;color:#1B2D4B";
    const name = document.createElement("span");
    name.textContent = hotel.name;
    const price = document.createElement("strong");
    price.textContent = hotel.pricePerNight ? `${hotel.pricePerNight} €` : "Voir";
    price.style.cssText = "white-space:nowrap;color:#1F8A74";
    row.append(name, price);
    row.addEventListener("click", () => onOpen(hotel.id));
    box.append(row);
  }
  return box;
}

function createPriceHTML(price: number | null, selected: boolean, hovered = false, text?: string) {
  const bg = selected || hovered ? "#2EC4A5" : "#1B2D4B";
  const scale = selected ? "scale(1.18)" : hovered ? "scale(1.22)" : "scale(1)";
  const shadow = hovered || selected
    ? "0 4px 16px rgba(46,196,165,0.45)"
    : "0 2px 8px rgba(0,0,0,0.25)";
  const label = text ?? (price ? `${price} €` : "?");
  return `<div style="
    background: ${bg};
    color: #fff;
    border-radius: 20px;
    padding: 5px 10px;
    font-size: 13px;
    font-weight: 700;
    white-space: nowrap;
    box-shadow: ${shadow};
    border: 2px solid #fff;
    transform: ${scale};
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    cursor: pointer;
    transition: transform 0.15s, background 0.15s, box-shadow 0.15s;
  ">${label}</div>`;
}

/** Repère réduit à un point quand son étiquette en cacherait une autre */
const DOT_HTML = `<div style="padding:7px;cursor:pointer"><div style="width:12px;height:12px;border-radius:50%;background:#1B2D4B;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.35)"></div></div>`;

function createStopMarkerHTML(label: string, pulsing: boolean) {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;user-select:none">
      <div style="
        background:#2EC4A5;color:#fff;
        font-size:12px;font-weight:800;
        padding:5px 13px;border-radius:10px;
        white-space:nowrap;
        box-shadow:0 3px 16px rgba(46,196,165,0.55);
        font-family:'Segoe UI',system-ui,-apple-system,sans-serif;
        margin-bottom:3px;
        letter-spacing:0.02em;
      ">${label}</div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #2EC4A5;margin-bottom:2px"></div>
      <div style="position:relative;width:14px;height:14px">
        ${pulsing ? `
          <div style="
            position:absolute;inset:-6px;
            border-radius:50%;
            background:rgba(46,196,165,0.25);
            animation:kw-pulse 1.6s ease-out infinite;
          "></div>
        ` : ""}
        <div style="
          position:relative;
          width:14px;height:14px;border-radius:50%;
          background:#2EC4A5;border:2.5px solid #fff;
          box-shadow:0 0 0 3px rgba(46,196,165,0.35);
        "></div>
      </div>
    </div>
  `;
}

function fitRoute(map: maplibregl.Map, coordinates: [number, number][]) {
  const box = new maplibregl.LngLatBounds();
  coordinates.forEach((c) => box.extend(c));
  map.fitBounds(
    box,
    { padding: map.getContainer().clientHeight < 450 ? { top: 56, bottom: 36, left: 50, right: 40 } : 60, duration: 600 }
  );
}

interface MapViewProps {
  route: { type: string; coordinates: [number, number][] } | null;
  hotels: Hotel[];
  origin: { name: string; lat: number; lng: number } | null;
  destination: { name: string; lat: number; lng: number } | null;
  selectedHotelId: string | null;
  hoveredHotelId?: string | null;
  onSelectHotel: (id: string) => void;
  onExpandHotel: (id: string) => void;
  // Point d'étape — synchronisation map ↔ timeline
  stopPct: number | null;
  waypoints: Array<{ lat: number; lng: number }>;
  onRouteClick: (pct: number) => void;
  getTimeAtPct: (pct: number) => string;
  stopPinPulsing?: boolean;
  flyToStop?: { lat: number; lng: number } | null;
}

export default function MapView({
  route, hotels, origin, destination, selectedHotelId, hoveredHotelId,
  onSelectHotel, onExpandHotel,
  stopPct, waypoints, onRouteClick, getTimeAtPct, stopPinPulsing = false,
  flyToStop,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const popupsRef = useRef<Map<string, maplibregl.Popup>>(new Map());
  const townsRef = useRef<Map<string, Hotel[]>>(new Map());
  const drawMarkersRef = useRef<() => void>(() => {});
  const stopMarkerRef = useRef<maplibregl.Marker | null>(null);
  const routeHoverPopupRef = useRef<maplibregl.Popup | null>(null);

  // Stable refs for callbacks
  const onSelectRef = useRef(onSelectHotel);
  const onExpandRef = useRef(onExpandHotel);
  const onRouteClickRef = useRef(onRouteClick);
  const getTimeAtPctRef = useRef(getTimeAtPct);
  const waypointsRef = useRef(waypoints);
  const routeRef = useRef(route);
  const zoomedRef = useRef(false);
  useEffect(() => { zoomedRef.current = !!flyToStop; }, [flyToStop]);
  useEffect(() => { onSelectRef.current = onSelectHotel; }, [onSelectHotel]);
  useEffect(() => { onExpandRef.current = onExpandHotel; }, [onExpandHotel]);
  useEffect(() => { onRouteClickRef.current = onRouteClick; }, [onRouteClick]);
  useEffect(() => { getTimeAtPctRef.current = getTimeAtPct; }, [getTimeAtPct]);
  useEffect(() => { waypointsRef.current = waypoints; }, [waypoints]);
  useEffect(() => { routeRef.current = route; }, [route]);

  // Init map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE,
      center: [2.5, 46.5],
      zoom: 5,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl(), "top-left");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    map.on("moveend", () => drawMarkersRef.current());
    map.on("resize", () => drawMarkersRef.current());

    // Popup réutilisable pour le hover route
    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      closeOnMove: false,
      offset: [0, -8],
      maxWidth: "none",
    });
    routeHoverPopupRef.current = hoverPopup;

    map.on("load", () => {
      map.addSource("route", {
        type: "geojson",
        // L'itinéraire a pu arriver avant la carte
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: routeRef.current?.coordinates ?? [] } },
      });

      // Halo blanc
      map.addLayer({
        id: "route-line-halo", type: "line", source: "route",
        paint: { "line-color": "#ffffff", "line-width": 11, "line-opacity": 0.6 },
        layout: { "line-cap": "round", "line-join": "round" },
      });
      // Tracé
      map.addLayer({
        id: "route-line", type: "line", source: "route",
        paint: { "line-color": "#2EC4A5", "line-width": 7, "line-opacity": 1 },
        layout: { "line-cap": "round", "line-join": "round" },
      });
      // Zone de hit invisible — plus large pour faciliter le clic
      map.addLayer({
        id: "route-line-hit", type: "line", source: "route",
        paint: { "line-color": "#2EC4A5", "line-width": 28, "line-opacity": 0.001 },
        layout: { "line-cap": "round", "line-join": "round" },
      });

      // Curseur sur hover de la route
      map.on("mouseenter", "route-line-hit", () => {
        map.getCanvas().style.cursor = "crosshair";
      });
      map.on("mouseleave", "route-line-hit", () => {
        map.getCanvas().style.cursor = "";
        hoverPopup.remove();
      });

      // pct par distance cumulée (pas par index) — les coords ne sont pas équidistantes
      function coordPct(coords: [number, number][], clickLng: number, clickLat: number): number {
        let minD = Infinity, minIdx = 0;
        coords.forEach(([cLng, cLat], i) => {
          const d = (cLng - clickLng) ** 2 + (cLat - clickLat) ** 2;
          if (d < minD) { minD = d; minIdx = i; }
        });
        let totalDist = 0, distToMin = 0;
        for (let i = 1; i < coords.length; i++) {
          const dx = coords[i][0] - coords[i - 1][0];
          const dy = coords[i][1] - coords[i - 1][1];
          const seg = Math.sqrt(dx * dx + dy * dy);
          if (i <= minIdx) distToMin += seg;
          totalDist += seg;
        }
        return Math.max(2, Math.min(98, Math.round((distToMin / (totalDist || 1)) * 100)));
      }

      // Tooltip temps au survol de la route
      map.on("mousemove", "route-line-hit", (e) => {
        const coords = routeRef.current?.coordinates;
        if (!coords?.length) return;
        const pct = coordPct(coords, e.lngLat.lng, e.lngLat.lat);
        const timeLabel = getTimeAtPctRef.current(pct);
        hoverPopup
          .setLngLat(e.lngLat)
          .setHTML(`
            <div style="
              background:#1B2D4B;color:#fff;
              font-size:12px;font-weight:800;
              padding:6px 13px;border-radius:10px;
              white-space:nowrap;
              font-family:'Segoe UI',system-ui,-apple-system,sans-serif;
              box-shadow:0 3px 10px rgba(0,0,0,0.3);
              letter-spacing:0.02em;
            ">
              🛏 Faire étape à <strong style="color:#72D6BE">${timeLabel}</strong>
            </div>
          `)
          .addTo(map);
      });

      // Clic sur la route → placer l'étape
      map.on("click", "route-line-hit", (e) => {
        const coords = routeRef.current?.coordinates;
        if (!coords?.length) return;
        const pct = coordPct(coords, e.lngLat.lng, e.lngLat.lat);
        hoverPopup.remove();
        onRouteClickRef.current(pct);
        e.preventDefault();
      });
    });

    // Carte agrandie ou réduite (téléphone) : on recadre le trajet, sauf si on est zoomé sur l'étape
    let fittedHeight = map.getContainer().clientHeight;
    let refit: ReturnType<typeof setTimeout> | undefined;
    map.on("resize", () => {
      clearTimeout(refit);
      refit = setTimeout(() => {
        const height = map.getContainer().clientHeight;
        if (Math.abs(height - fittedHeight) < 100) return;
        fittedHeight = height;
        if (!zoomedRef.current && routeRef.current) fitRoute(map, routeRef.current.coordinates);
      }, 300);
    });

    mapRef.current = map;
    return () => {
      clearTimeout(refit);
      map.remove();
      mapRef.current = null;
      stopMarkerRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update route source
  useEffect(() => {
    // Source pas encore créée : le "load" de la carte lira routeRef
    const src = mapRef.current?.getSource("route") as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: "Feature", properties: {},
      geometry: { type: "LineString", coordinates: route?.coordinates ?? [] },
    });
  }, [route]);

  // Fit bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (route && route.coordinates.length > 0) {
      fitRoute(map, route.coordinates);
    } else if (origin && destination) {
      map.fitBounds(
        [[Math.min(origin.lng, destination.lng), Math.min(origin.lat, destination.lat)],
         [Math.max(origin.lng, destination.lng), Math.max(origin.lat, destination.lat)]],
        { padding: 60 }
      );
    }
  }, [route, origin, destination]);

  // Origin/destination markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers: maplibregl.Marker[] = [];
    if (origin) {
      const el = document.createElement("div");
      el.style.cssText = "width:14px;height:14px;border-radius:50%;background:#2EC4A5;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)";
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([origin.lng, origin.lat])
        .setPopup(new maplibregl.Popup({ offset: 20 }).setText(origin.name.split(",")[0]))
        .addTo(map));
    }
    if (destination) {
      const el = document.createElement("div");
      el.style.cssText = "width:14px;height:14px;border-radius:50%;background:#06D6A0;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)";
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([destination.lng, destination.lat])
        .setPopup(new maplibregl.Popup({ offset: 20 }).setText(destination.name.split(",")[0]))
        .addTo(map));
    }
    return () => markers.forEach((m) => m.remove());
  }, [origin, destination]);

  // ── Pin d'étape sur la carte — synchronisé avec stopPct ──────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (stopPct === null) {
      stopMarkerRef.current?.remove();
      stopMarkerRef.current = null;
      return;
    }

    // Positionner sur la polyline exacte (distance cumulée) — pas sur les waypoints grossiers
    const coords = routeRef.current?.coordinates;
    let lat: number, lng: number;
    if (coords && coords.length > 1) {
      ({ lat, lng } = pointAtPct(coords, stopPct));
    } else if (waypoints.length) {
      const idx = Math.min(waypoints.length - 1, Math.floor((stopPct / 100) * waypoints.length));
      lat = waypoints[idx].lat;
      lng = waypoints[idx].lng;
    } else {
      return;
    }
    const label = getTimeAtPct(stopPct);

    if (stopMarkerRef.current) {
      // Mise à jour position + contenu
      stopMarkerRef.current.setLngLat([lng, lat]);
      stopMarkerRef.current.getElement().innerHTML = createStopMarkerHTML(label, stopPinPulsing);
    } else {
      const el = document.createElement("div");
      el.innerHTML = createStopMarkerHTML(label, stopPinPulsing);
      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
        .setLngLat([lng, lat])
        .addTo(map);
      // Au-dessus des prix, sans gêner leurs clics
      el.style.zIndex = "20";
      el.style.pointerEvents = "none";
      stopMarkerRef.current = marker;
    }
  }, [stopPct, waypoints, stopPinPulsing, getTimeAtPct]);

  // ── Hotel markers ──────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    popupsRef.current.forEach((p) => p.remove());
    markersRef.current.clear();
    popupsRef.current.clear();

    const towns = new Map<string, Hotel[]>();
    hotels.filter((h) => h.precision === "town").forEach((h) => {
      const key = `${h.lat},${h.lng}`;
      towns.set(key, [...(towns.get(key) ?? []), h]);
    });
    townsRef.current = towns;
    towns.forEach((group, key) => {
      const el = document.createElement("div");
      el.innerHTML = createPriceHTML(null, false, false, townLabel(group));
      const content = createTownPopup(group, (id) => { popup.remove(); onExpandRef.current(id); });
      const popup = new maplibregl.Popup({ offset: [0, -8], maxWidth: "300px", closeButton: false }).setDOMContent(content);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasOpen = popup.isOpen();
        popupsRef.current.forEach((p) => p.remove());
        if (wasOpen) return;
        // Petite carte (téléphone) : liste plus courte, repère ramené au centre
        const height = map.getContainer().clientHeight;
        content.style.maxHeight = `${Math.min(260, Math.round(height * 0.42))}px`;
        popup.setLngLat([group[0].lng, group[0].lat]).addTo(map);
        if (height < 450) map.easeTo({ center: [group[0].lng, group[0].lat], duration: 400 });
      });
      markersRef.current.set(key, new maplibregl.Marker({ element: el }).setLngLat([group[0].lng, group[0].lat]).addTo(map));
      popupsRef.current.set(key, popup);
    });

    hotels.filter((h) => !h.precision).forEach((hotel) => {
      const el = document.createElement("div");
      el.innerHTML = createPriceHTML(hotel.pricePerNight, false);

      const popup = new maplibregl.Popup({
        offset: [0, -8], maxWidth: "300px",
        closeOnMove: false, closeButton: false, closeOnClick: false,
      }).setHTML(`
        <div class="kw-popup-card" style="width:260px;font-family:system-ui,sans-serif;position:relative;border-radius:18px;overflow:hidden;background:rgba(255,255,255,0.72);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);">
          <!-- Photo -->
          <div style="width:100%;height:148px;overflow:hidden;position:relative">
            <img src="${esc(hotel.imageUrl)}" style="width:100%;height:100%;object-fit:cover;display:block"
              onerror="this.src='/hotel-sans-photo.svg'"/>
            <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,0) 50%,rgba(0,0,0,0.28) 100%)"></div>
          </div>
          <!-- Croix — visible au hover via CSS -->
          <button
            class="kw-close-btn" aria-label="Fermer"
            onclick="window.__kipwayClose('${esc(hotel.id)}')"
            style="position:absolute;top:10px;right:10px;width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,0.45);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:none;cursor:pointer;color:#fff;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity 0.15s,background 0.15s;line-height:1;padding:0"
          >✕</button>
          <!-- Infos -->
          <div style="padding:12px 14px 14px">
            <div style="font-weight:800;font-size:14px;color:#1B2D4B;margin-bottom:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:'Nunito',system-ui,sans-serif">${esc(hotel.name)}</div>
            <div style="font-size:11px;color:#6B7280;margin-bottom:10px;display:flex;gap:6px;align-items:center">
              ${hotel.rating ? `<span style="background:rgba(240,210,100,0.22);border:1px solid rgba(240,210,100,0.5);color:#A07000;font-weight:700;padding:1px 7px;border-radius:20px;font-size:11px">★ ${esc(hotel.rating)}</span>` : ""}
              <span>${esc(hotel.city)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span style="font-size:12px;color:#2EC4A5;font-weight:700;background:rgba(46,196,165,0.10);border:1px solid rgba(46,196,165,0.22);padding:3px 9px;border-radius:20px">${detourLabel(hotel.detourMinutes ?? 0)}</span>
              <button onclick="window.__kipwayExpand('${esc(hotel.id)}')" style="padding:7px 16px;border-radius:20px;background:linear-gradient(135deg,#2EC4A5,#72D6BE);color:#fff;border:none;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 3px 10px rgba(46,196,165,0.4)">Voir →</button>
            </div>
          </div>
        </div>
      `);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([hotel.lng, hotel.lat])
        .addTo(map);

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        // Carte trop petite pour l'aperçu : on ouvre la fiche
        if (map.getContainer().clientHeight < 450) { onExpandRef.current(hotel.id); return; }
        onSelectRef.current(hotel.id);

        // Ferme les autres popups d'abord
        popupsRef.current.forEach((p, pid) => {
          if (pid !== hotel.id && p.isOpen()) p.remove();
        });

        if (popup.isOpen()) {
          popup.remove();
          return;
        }

        // Zone centrale = 60% du viewport de la carte (marges 20% de chaque côté).
        // Si l'hôtel est dedans → popup direct, pas de déplacement.
        // Si l'hôtel est en bordure (20% extérieur) → flyTo fluide, popup après.
        const { width, height } = map.getContainer().getBoundingClientRect();
        const pt = map.project([hotel.lng, hotel.lat]);
        const inCenter = width > 0 &&
          pt.x > width * 0.20 && pt.x < width * 0.80 &&
          pt.y > height * 0.20 && pt.y < height * 0.80;

        popup.setLngLat([hotel.lng, hotel.lat]).addTo(map);
        if (!inCenter) {
          const currentZoom = map.getZoom();
          map.flyTo({
            center: [hotel.lng, hotel.lat],
            zoom: currentZoom,
            duration: 900,
            essential: true,
            curve: 1,
          });
        }
      });

      markersRef.current.set(hotel.id, marker);
      popupsRef.current.set(hotel.id, popup);
    });

    (window as any).__kipwayExpand = (id: string) => onExpandRef.current(id);
    (window as any).__kipwayClose  = (id: string) => { popupsRef.current.get(id)?.remove(); onSelectRef.current(id); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotels]);

  // Étiquettes de prix : les moins chères d'abord, un simple point si la place est prise
  useEffect(() => {
    drawMarkersRef.current = () => {
      const map = mapRef.current;
      if (!map) return;
      const items = [...markersRef.current].map(([id, marker]) => {
        const town = townsRef.current.get(id);
        const group = town ?? hotels.filter((h) => h.id === id);
        return {
          el: marker.getElement(),
          at: map.project(marker.getLngLat()),
          label: town ? townLabel(town) : group[0]?.pricePerNight ? `${group[0].pricePerNight} €` : "Hôtel",
          price: Math.min(...group.map((h) => h.pricePerNight ?? 9999)),
          selected: group.some((h) => h.id === selectedHotelId),
          hovered: group.some((h) => h.id === hoveredHotelId),
        };
      });
      items.sort((a, b) => Number(b.hovered) - Number(a.hovered) || Number(b.selected) - Number(a.selected) || a.price - b.price);

      type Box = { x: number; y: number; w: number; h: number }; // centre et taille
      const taken: Box[] = [];
      if (stopMarkerRef.current) {
        const p = map.project(stopMarkerRef.current.getLngLat());
        taken.push({ x: p.x, y: p.y - 32, w: 72, h: 32 }); // l'heure, au-dessus du point
      }
      for (const { el, at, label, selected, hovered } of items) {
        const box = { x: at.x, y: at.y, w: label.length * 8 + 26, h: 32 };
        const free = taken.every((t) => Math.abs(t.x - box.x) * 2 >= t.w + box.w || Math.abs(t.y - box.y) * 2 >= t.h + box.h);
        const full = free || selected || hovered;
        el.innerHTML = full ? createPriceHTML(null, selected, hovered, label) : DOT_HTML;
        el.style.zIndex = hovered ? "10" : selected ? "5" : full ? "2" : "1";
        if (full) taken.push(box);
      }
    };
    drawMarkersRef.current();
  }, [selectedHotelId, hoveredHotelId, hotels, stopPct]);


  // Zoom vers le point d'étape quand les hôtels arrivent
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToStop) return;
    map.flyTo({
      center: [flyToStop.lng, flyToStop.lat],
      zoom: 10,
      duration: 1400,
      essential: true,
      curve: 1.4,
    });
  }, [flyToStop]);

  return (
    <>
      <style>{`
        @keyframes kw-pulse {
          0%   { transform: scale(1); opacity: 0.7; }
          100% { transform: scale(2.8); opacity: 0; }
        }
        .maplibregl-popup-content {
          padding: 0 !important;
          border-radius: 18px !important;
          overflow: hidden !important;
          background: transparent !important;
          box-shadow: 0 8px 40px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.6) !important;
          border: 1px solid rgba(255,255,255,0.55) !important;
        }
        .maplibregl-popup-tip { display: none !important; }
        .kw-popup-card:hover .kw-close-btn { opacity: 1 !important; }
        @media (hover: none) { .kw-close-btn { opacity: 1 !important; width: 36px !important; height: 36px !important; } }
        .kw-close-btn:hover { background: rgba(0,0,0,0.65) !important; }
      `}</style>
      <div ref={containerRef} style={{ height: "100%", width: "100%", background: "#e8e8e8" }} />
    </>
  );
}
