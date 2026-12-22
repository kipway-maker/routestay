/**
 * hotels-rapidapi.ts
 * Wrapper Hotels.com via RapidAPI (hotels4 — endpoints v3)
 *
 * Flow :
 *   1. reverseGeocode lat/lng → nom de ville (MapTiler)
 *   2. /locations/v3/search?q=ville → gaiaId (regionId Hotels.com)
 *   3. POST /properties/v3/list  → LodgingCard[] avec nom, prix, photos, URL directe
 *
 * Note : v3/list ne retourne pas de coordonnées par hôtel
 *        → on place l'hôtel au centre de sa commune (precision: "town")
 */

import { Hotel } from "./amadeus";
import { haversineKm } from "./route-utils";
import { CITY_CACHE_SECONDS, fetchOpts } from "./fetch-opts";
import { createTownFinder } from "./town-location";

const RAPIDAPI_HOST = "hotels4.p.rapidapi.com";
const BASE_URL = `https://${RAPIDAPI_HOST}`;

function headers() {
  return {
    "X-RapidAPI-Key": process.env.RAPIDAPI_KEY!,
    "X-RapidAPI-Host": RAPIDAPI_HOST,
  };
}

/** Reverse geocode lat/lng → nom de ville via MapTiler */
async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
  if (!key) return null;
  const url = `https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${key}&language=fr&types=municipality`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const feature = data?.features?.[0];
  return feature?.text_fr ?? feature?.text ?? null;
}

/** Résout le gaiaId Hotels.com pour une ville */
async function resolveGaiaId(
  lat: number,
  lng: number
): Promise<{ gaiaId: string; cityName: string; cityLat: number; cityLng: number } | null> {
  const cityName = await reverseGeocode(lat, lng);
  if (!cityName) return null;

  const url = `${BASE_URL}/locations/v3/search?q=${encodeURIComponent(cityName + " France")}&locale=fr_FR&langid=1036&siteid=300000001`;
  const res = await fetch(url, { headers: headers(), ...fetchOpts(CITY_CACHE_SECONDS) });
  if (!res.ok) throw new Error(`Hotels4 locations/v3/search ${res.status}`);
  const data = await res.json();

  const suggestions: any[] = data?.sr ?? [];
  // Des communes différentes portent le même nom : on garde la plus proche du point d'étape
  const nearest = suggestions
    .map((s: any) => ({ s, cLat: Number(s.coordinates?.lat), cLng: Number(s.coordinates?.long) }))
    .filter((c) => c.s.gaiaId && Number.isFinite(c.cLat) && Number.isFinite(c.cLng))
    .map((c) => ({ ...c, km: haversineKm(lat, lng, c.cLat, c.cLng) }))
    .filter((c) => c.km <= 30)
    // La ville entière plutôt qu'un de ses quartiers
    .sort((a, b) => Number(b.s.type === "CITY") - Number(a.s.type === "CITY") || a.km - b.km)[0];

  if (!nearest) return null;

  return {
    gaiaId:   String(nearest.s.gaiaId),
    cityName: nearest.s.regionNames?.shortName ?? cityName,
    cityLat:  nearest.cLat,
    cityLng:  nearest.cLng,
  };
}

/** Fetch hôtels pour un gaiaId (regionId) */
async function fetchHotels(
  gaiaId: string,
  cityLat: number,
  cityLng: number,
  checkIn: string,   // "YYYY-MM-DD"
  checkOut: string,
  allRoutePoints: Array<{ lat: number; lng: number }>
): Promise<Hotel[]> {
  const [ciY, ciM, ciD] = checkIn.split("-").map(Number);
  const [coY, coM, coD] = checkOut.split("-").map(Number);

  const body = {
    currency: "EUR",
    // Site français : le site américain (300000001) renvoie des prix en dollars
    eapid: 10,
    locale: "fr_FR",
    siteId: 300000010,
    destination: { regionId: gaiaId },
    checkInDate:  { day: ciD, month: ciM, year: ciY },
    checkOutDate: { day: coD, month: coM, year: coY },
    rooms: [{ adults: 1 }],
    resultsStartingIndex: 0,
    resultsSize: 25,
    sort: "PRICE_LOW_TO_HIGH",
  };

  const list = () => fetch(`${BASE_URL}/properties/v3/list`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...fetchOpts(),
    signal: AbortSignal.timeout(9_000),
  });
  // Réponse habituelle en 3 à 5 s, mais l'API se bloque parfois : un second essai suffit en général
  const res = await list().catch(list);
  if (!res.ok) throw new Error(`Hotels4 properties/v3/list ${res.status}`);
  const data = await res.json();

  const listings: any[] = data?.data?.propertySearch?.propertySearchListings ?? [];

  // Trouver le point de route le plus proche du centre-ville
  let minDistCity = Infinity;
  let nearestCityIdx = 0;
  for (let i = 0; i < allRoutePoints.length; i++) {
    const d = haversineKm(cityLat, cityLng, allRoutePoints[i].lat, allRoutePoints[i].lng);
    if (d < minDistCity) { minDistCity = d; nearestCityIdx = i; }
  }
  if (minDistCity > 30) return []; // ville trop loin de la route

  const townOf = createTownFinder(cityLat, cityLng);
  const cards = listings.filter((item) => item.__typename === "LodgingCard" && item.headingSection);
  const nameOf = (item: any): string => (item.headingSection.heading ?? "Hôtel").trim();
  const townNameOf = (item: any): string => item.headingSection.messages?.[0]?.text ?? "";
  const towns = await Promise.all(
    cards.map((item) => townOf(nameOf(item), townNameOf(item), item.cardLink?.resource?.value ?? "")),
  );

  const hotels: Hotel[] = [];

  for (const [i, item] of cards.entries()) {
    const name = nameOf(item);
    const town = towns[i];

    // Prix : cherche DisplayPrice LEAD
    let price: number | null = null;
    try {
      for (const line of item.priceSection?.priceSummary?.displayMessages ?? []) {
        for (const li of line.lineItems ?? []) {
          if (li.__typename === "DisplayPrice" && li.role === "LEAD") {
            const raw = li.price?.formatted ?? "";
            const num = parseFloat(raw.replace(/[^0-9,]/g, "").replace(",", "."));
            if (raw.includes("€") && !isNaN(num)) price = Math.round(num);
            break;
          }
        }
        if (price !== null) break;
      }
    } catch { /* ignore */ }

    // Photos — plusieurs chemins possibles selon la version API
    const mediaItems: any[] = item.mediaSection?.gallery?.media ?? [];
    const photos: string[] = mediaItems
      .map((m: any) =>
        m?.media?.url ??          // chemin v3 standard
        m?.url ??                 // chemin alternatif
        m?.image?.url ??          // autre variante
        null
      )
      .filter(Boolean)
      .slice(0, 10);

    const imageUrl = photos[0]
      ?? "https://images.unsplash.com/photo-1566073771259-470ec8958588?w=600&h=400&fit=crop";

    // URL directe Hotels.com avec dates déjà incluses
    const directUrl: string = item.cardLink?.resource?.value ?? "";

    const lat = town?.lat ?? cityLat;
    const lng = town?.lng ?? cityLng;

    const kmFromRoute    = Math.min(...allRoutePoints.map((p) => haversineKm(lat, lng, p.lat, p.lng)));
    const detourKm       = Math.round(kmFromRoute * 2 * 10) / 10;
    const detourMinutes  = town ? Math.round((detourKm / 65) * 60) : null;
    const routePositionPct = Math.round(
      (nearestCityIdx / Math.max(allRoutePoints.length - 1, 1)) * 100
    );

    hotels.push({
      id:                  `hotelscom-${item.id}`,
      name,
      lat,
      lng,
      precision:           town ? "town" : "unknown",
      distanceFromRouteKm: Math.round(kmFromRoute * 10) / 10,
      detourKm,
      detourMinutes,
      routePositionPct,
      city:                town?.name ?? townNameOf(item),
      pricePerNight:       price,
      currency:            "EUR",
      rating:              (() => {
        try {
          // Cherche la note guest (sur 10) dans plusieurs champs possibles de l'API v3
          const raw =
            item.reviews?.score ??
            item.reviewInfo?.summary?.overallScoreWithDescriptionA11y?.value ??
            item.guestReviews?.rating ??
            item.reviewSummary?.overallScoreWithDescriptionA11y?.value ??
            null;
          if (raw != null) {
            const n = parseFloat(String(raw).replace(/[^0-9.]/g, ""));
            if (!isNaN(n) && n > 0) return Math.round((n > 5 ? n / 2 : n) * 10) / 10;
          }
          // Fallback : étoiles de l'hôtel (star rating sur 5)
          const stars = item.star ?? item.starRating?.star ?? item.hotelStarRating ?? null;
          if (stars != null) {
            const n = parseFloat(String(stars));
            if (!isNaN(n) && n > 0) return Math.round(Math.min(n, 5) * 10) / 10;
          }
          return null;
        } catch { return null; }
      })(),
      imageUrl,
      images:              photos.length >= 2 ? photos : [
        imageUrl,
        "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=600&h=400&fit=crop",
        "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=600&h=400&fit=crop",
      ],
      checkinDeadline:     null,
      hasEVCharger:        false,
      accommodationType:   "hotel",
      source:              "hotels_com" as any,
      bookingUrl:          directUrl,  // URL Hotels.com directe avec dates
      address:             "",
    });
  }

  return hotels;
}

/** Point d'entrée principal */
export async function searchHotelsViaHotelsCom(
  points: Array<{ lat: number; lng: number }>,
  checkIn: string,
  checkOut: string
): Promise<Hotel[]> {
  if (!process.env.RAPIDAPI_KEY) return [];

  // 10 points équidistants sur la route
  const TARGET_SAMPLES = 10;
  const step = Math.max(1, Math.floor(points.length / TARGET_SAMPLES));
  const sampled = points.filter((_, i) => i % step === 0).slice(0, TARGET_SAMPLES);

  // Phase 1 : résolution des gaiaIds en parallèle
  const resolved = await Promise.allSettled(
    sampled.map((point) => resolveGaiaId(point.lat, point.lng))
  );

  // Déduplique les gaiaId (même ville depuis deux points proches)
  const uniqueGaiaIds = new Map<string, { cityLat: number; cityLng: number }>();
  for (const r of resolved) {
    if (r.status === "fulfilled" && r.value) {
      const { gaiaId, cityLat, cityLng } = r.value;
      if (!uniqueGaiaIds.has(gaiaId)) uniqueGaiaIds.set(gaiaId, { cityLat, cityLng });
    }
  }
  console.log(`[HotelsCom] ${sampled.length} points → ${uniqueGaiaIds.size} villes uniques`);

  let failure: unknown = resolved.find((r) => r.status === "rejected")?.reason;

  // Phase 2 : fetch hôtels pour chaque ville
  const allHotels: Hotel[] = [];
  const seen = new Set<string>();

  await Promise.allSettled(
    Array.from(uniqueGaiaIds.entries()).map(async ([gaiaId, { cityLat, cityLng }]) => {
      try {
        const hotels = await fetchHotels(gaiaId, cityLat, cityLng, checkIn, checkOut, points);
        for (const h of hotels) {
          if (!seen.has(h.id)) { seen.add(h.id); allHotels.push(h); }
        }
      } catch (err) {
        console.warn(`[HotelsCom] gaiaId ${gaiaId} :`, String(err));
        failure = err;
      }
    })
  );

  // Une panne ne doit pas passer pour « aucun hôtel ici »
  if (!allHotels.length && failure) throw failure;

  console.log(`[HotelsCom] ${allHotels.length} hôtels trouvés`);
  return allHotels;
}
