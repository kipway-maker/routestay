import { NextRequest, NextResponse } from "next/server";
import { sampleRoutePoints } from "@/lib/route-utils";
import { fetchOpts } from "@/lib/fetch-opts";

const isPoint = (p: { lat?: unknown; lng?: unknown } | null | undefined): p is { lat: number; lng: number } =>
  typeof p?.lat === "number" && typeof p?.lng === "number" && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const { origin, destination } = body ?? {};
  if (!isPoint(origin) || !isPoint(destination)) {
    return NextResponse.json({ error: "Départ ou arrivée invalide" }, { status: 400 });
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, fetchOpts(24 * 3600));
    // 400 : aucune route entre les deux points ; au-delà, le service est en panne
    if (!res.ok && res.status !== 400) throw new Error(`OSRM ${res.status}`);
    const data = await res.json();
    const route = data.routes?.[0];
    // Le service part de la route la plus proche, même à l'autre bout d'un océan (en mètres)
    const offRoad = (data.waypoints ?? []).some((w: { distance?: number }) => (w.distance ?? 0) > 20_000);

    if (!route || offRoad || route.distance < 1000) {
      return NextResponse.json({ error: "Aucune route" }, { status: 404 });
    }
    return NextResponse.json({
      geometry: route.geometry,
      distance: route.distance,
      duration: route.duration,
      waypoints: sampleRoutePoints(route.geometry, 50), // tous les 50 km
    });
  } catch (e) {
    console.error("[Directions]", String(e));
    return NextResponse.json({ error: "Itinéraire indisponible" }, { status: 502 });
  }
}
