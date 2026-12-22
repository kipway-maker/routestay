export interface RoutePoint {
  lat: number;
  lng: number;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function sampleRoutePoints(
  geometry: { type: string; coordinates: [number, number][] },
  intervalKm: number
): RoutePoint[] {
  const coords = geometry.coordinates; // [lng, lat]
  if (!coords || coords.length === 0) return [];

  const result: RoutePoint[] = [{ lat: coords[0][1], lng: coords[0][0] }];

  let accumulatedKm = 0;
  let nextThreshold = intervalKm;

  for (let i = 1; i < coords.length; i++) {
    const [lng1, lat1] = coords[i - 1];
    const [lng2, lat2] = coords[i];
    const segmentKm = haversineKm(lat1, lng1, lat2, lng2);
    accumulatedKm += segmentKm;

    while (accumulatedKm >= nextThreshold) {
      // Interpolate position at the threshold
      const overshoot = accumulatedKm - nextThreshold;
      const t = 1 - overshoot / segmentKm;
      result.push({
        lat: lat1 + t * (lat2 - lat1),
        lng: lng1 + t * (lng2 - lng1),
      });
      nextThreshold += intervalKm;
    }
  }

  // Always include destination
  const last = coords[coords.length - 1];
  const lastPoint = { lat: last[1], lng: last[0] };
  const prev = result[result.length - 1];
  if (haversineKm(prev.lat, prev.lng, lastPoint.lat, lastPoint.lng) > 1) {
    result.push(lastPoint);
  }

  return result;
}

/** Aller-retour estimé depuis le point de route le plus proche, à vol d'oiseau et à 65 km/h */
export function estimateDetourMinutes(lat: number, lng: number, route: [number, number][]): number {
  let nearestKm = Infinity;
  for (const [rLng, rLat] of route) nearestKm = Math.min(nearestKm, haversineKm(lat, lng, rLat, rLng));
  return Math.round(((nearestKm * 2) / 65) * 60);
}

export function detourLabel(minutes: number): string {
  return minutes === 0 ? "🛣 Sur la route" : `↗ ~${minutes} min`;
}

/** Point situé à pct % de la longueur du tracé, comme le repère d'étape de la carte */
export function pointAtPct(route: [number, number][], pct: number): RoutePoint {
  const lengths = [0];
  for (let i = 1; i < route.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
  }
  const target = (pct / 100) * lengths[lengths.length - 1];
  const i = Math.max(1, lengths.findIndex((d) => d >= target));
  const segment = lengths[i] - lengths[i - 1];
  const t = segment > 0 ? (target - lengths[i - 1]) / segment : 0;
  return {
    lng: route[i - 1][0] + t * (route[i][0] - route[i - 1][0]),
    lat: route[i - 1][1] + t * (route[i][1] - route[i - 1][1]),
  };
}
