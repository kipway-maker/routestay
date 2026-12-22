import { NextRequest, NextResponse } from "next/server";
import { searchHotelsViaBooking } from "@/lib/booking-rapidapi";
import { searchHotelsViaHotelsCom } from "@/lib/hotels-rapidapi";
import { searchHotelsViaOverpass } from "@/lib/overpass";
import { getCheckDates } from "@/lib/affiliate";
import { Hotel } from "@/lib/amadeus";
import { haversineKm } from "@/lib/route-utils";

function deduplicateByProximity(hotels: Hotel[]): Hotel[] {
  const THRESHOLD_KM = 0.2;
  const nameKey = (h: Hotel) => h.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const kept: Hotel[] = [];
  for (const hotel of hotels) {
    const twin = kept.find(
      (k) => k.precision || hotel.precision
        // Position à la commune près : seul le même nom désigne le même hôtel
        ? k.source !== hotel.source && nameKey(k) === nameKey(hotel) && haversineKm(k.lat, k.lng, hotel.lat, hotel.lng) < 10
        : haversineKm(k.lat, k.lng, hotel.lat, hotel.lng) < THRESHOLD_KM
    );
    if (!twin) { kept.push(hotel); continue; }
    const twinPrice  = twin.pricePerNight;
    const hotelPrice = hotel.pricePerNight;
    if (hotelPrice !== null && (twinPrice === null || hotelPrice < twinPrice)) {
      kept[kept.indexOf(twin)] = hotel;
    }
  }
  return kept;
}

export async function POST(req: NextRequest) {
  const { stopPoint, stopPct = 50, departureDate, sources } = (await req.json().catch(() => null)) ?? {};

  const { lat, lng } = stopPoint ?? {};
  const validPoint = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const validDate = departureDate == null || (/^\d{4}-\d{2}-\d{2}$/.test(departureDate) && !isNaN(Date.parse(departureDate)));
  if (!validPoint || !validDate) {
    return NextResponse.json({ error: "Étape ou date invalide" }, { status: 400 });
  }

  const activeSources: string[] = Array.isArray(sources) ? sources : ["hotels_com", "booking"];
  const { checkIn, checkOut } = getCheckDates(departureDate ?? null);

  // Les wrappers RapidAPI acceptent points[] — on passe [stopPoint] pour cibler une seule ville
  const singlePoint = [stopPoint];
  const tasks: Promise<Hotel[]>[] = [];
  let failed = false;

  if (process.env.RAPIDAPI_KEY) {
    if (activeSources.includes("hotels_com"))
      tasks.push(searchHotelsViaHotelsCom(singlePoint, checkIn, checkOut).catch((e) => { console.error("[HotelsCom]", String(e)); failed = true; return []; }));
    if (activeSources.includes("booking"))
      tasks.push(searchHotelsViaBooking(singlePoint, checkIn, checkOut).catch((e) => { console.error("[Booking]", e); return []; }));
    // TripAdvisor retiré : sans coordonnées, impossible de vérifier que la ville est sur la route
  }

  // OSM — pas un site de réservation, prix/photos non disponibles
  // tasks.push(searchHotelsViaOverpass(stopPoint, 25).catch((e) => { console.error("[OSM]", e); return []; }));

  const results = await Promise.all(tasks);
  const allHotels: Hotel[] = [];
  results.forEach((r) => allHotels.push(...r));

  // Aligne routePositionPct sur le stopPct réel de l'user
  const withPct = allHotels.map((h) => ({ ...h, routePositionPct: Math.round(stopPct) }));

  const deduplicated = deduplicateByProximity(withPct);
  console.log(`[Hotels] stopPct=${stopPct}% → ${allHotels.length} bruts → ${deduplicated.length} après dédup`);

  if (!deduplicated.length && failed) {
    return NextResponse.json({ error: "Source d'hôtels indisponible" }, { status: 502 });
  }
  return NextResponse.json(deduplicated);
}
