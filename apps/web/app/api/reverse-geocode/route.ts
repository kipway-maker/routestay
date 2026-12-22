import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  // Arrondi à 1 km environ : assez pour nommer la ville, et la réponse resservira
  const lat = Number(Number(req.nextUrl.searchParams.get("lat") ?? NaN).toFixed(2));
  const lng = Number(Number(req.nextUrl.searchParams.get("lng") ?? NaN).toFixed(2));
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return NextResponse.json({ city: null }, { status: 400 });

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&accept-language=fr`;
    const res = await fetch(url, {
      headers: { "User-Agent": "KipWay/1.0" },
      next: { revalidate: 86400 }, // cache 24h côté serveur
    });
    const data = await res.json();
    const addr = data.address ?? {};
    const city =
      addr.city || addr.town || addr.village || addr.municipality || addr.county || null;
    return NextResponse.json({ city });
  } catch {
    return NextResponse.json({ city: null });
  }
}
