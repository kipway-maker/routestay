import { CITY_CACHE_SECONDS } from "./fetch-opts";
import { haversineKm } from "./route-utils";

export interface Town { name: string; lat: number; lng: number }

const MAX_KM = 40;

const slug = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Commune française portant ce nom, la plus proche du point donné */
async function findTown(name: string, lat: number, lng: number): Promise<Town | null> {
  const wanted = slug(name);
  if (wanted.length < 2) return null;
  try {
    const res = await fetch(
      `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(name)}&type=municipality&limit=10&lat=${lat.toFixed(2)}&lon=${lng.toFixed(2)}`,
      { signal: AbortSignal.timeout(3000), next: { revalidate: CITY_CACHE_SECONDS } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    const nearest = (data?.features ?? [])
      .map((f: any) => {
        const [tLng, tLat] = f.geometry.coordinates;
        return { name: f.properties.label as string, lat: tLat, lng: tLng, km: haversineKm(lat, lng, tLat, tLng) };
      })
      // « Saint-Agnan » désigne aussi « Saint-Agnan-en-Morvan »
      .filter((t: Town & { km: number }) => t.km <= MAX_KM && `${slug(t.name)}-`.startsWith(`${wanted}-`))
      .sort((a: { km: number }, b: { km: number }) => a.km - b.km)[0];
    return nearest ? { name: nearest.name, lat: nearest.lat, lng: nearest.lng } : null;
  } catch {
    return null;
  }
}

/**
 * Commune d'un hôtel Hotels.com, qui ne fournit pas de position :
 * le nom affiché, sinon la fin de l'adresse de la fiche
 * (« …/ho716348064/hotel-du-commerce-semur-en-auxois-france/ »).
 */
export function createTownFinder(lat: number, lng: number) {
  const known = new Map<string, Promise<Town | null>>();
  const find = (name: string) => {
    const key = slug(name);
    if (!known.has(key)) known.set(key, findTown(name, lat, lng));
    return known.get(key)!;
  };

  return async (hotelName: string, shownTown: string, url: string): Promise<Town | null> => {
    const shown = shownTown ? await find(shownTown) : null;
    if (shown) return shown;

    const path = url.match(/\/ho\d+\/([^/?]+)-france\//)?.[1];
    if (!path) return null;
    const nameSlug = slug(hotelName);
    if (path.startsWith(`${nameSlug}-`)) return find(path.slice(nameSlug.length + 1).replace(/-/g, " "));

    // Nom différent dans l'adresse : essaie les derniers mots, du plus long au plus court
    const words = path.split("-");
    for (let n = Math.min(5, words.length - 1); n >= 1; n--) {
      const town = await find(words.slice(-n).join(" "));
      if (town) return town;
    }
    return null;
  };
}
