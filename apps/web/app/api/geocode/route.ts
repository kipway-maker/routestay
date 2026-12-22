import { NextRequest, NextResponse } from "next/server";

/**
 * Recherche de lieux, deux sources interrogées en parallèle :
 *  - IGN Géoplateforme (France) : adresses avec numéro, gares, aéroports, sites
 *  - MapTiler : villes et régions, adresses à l'étranger
 * Si l'une ne répond pas, l'autre suffit.
 */

type Kind = "city" | "region" | "county" | "address" | "street" | "poi";

interface Candidate {
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
  type: string;
  kind: Kind;
  country: string;
  /** Lieu majeur selon l'IGN */
  major?: boolean;
}

const MAX_RESULTS = 6;
const TIMEOUT_MS = 3000;

const MAPTILER_TYPES: Record<string, { label: string; kind: Kind }> = {
  municipality:          { label: "Ville",       kind: "city" },
  municipal_district:    { label: "Ville",       kind: "city" },
  joint_municipality:    { label: "Commune",     kind: "city" },
  joint_submunicipality: { label: "Commune",     kind: "city" },
  locality:              { label: "Lieu",        kind: "street" },
  neighbourhood:         { label: "Quartier",    kind: "street" },
  place:                 { label: "Lieu",        kind: "street" },
  county:                { label: "Département", kind: "county" },
  subregion:             { label: "Région",      kind: "region" },
  region:                { label: "Région",      kind: "region" },
  address:               { label: "Adresse",     kind: "address" },
  road:                  { label: "Rue",         kind: "street" },
};

/** Types de lieux IGN utiles comme départ ou arrivée ; les autres sont ignorés */
const IGN_POI: Record<string, string> = {
  "gare voyageurs uniquement": "Gare",
  "gare voyageurs et fret":    "Gare",
  "arrêt voyageurs":           "Gare",
  "gare routière":             "Gare",
  "gare maritime":             "Port",
  "station de métro":          "Station",
  "aérodrome":                 "Aérodrome",
  "aérogare":                  "Terminal",
  "port":                      "Port",
  "parc de loisirs":           "Loisirs",
  "parc zoologique":           "Loisirs",
  "monument":                  "Monument",
  "musée":                     "Musée",
  "château":                   "Château",
  "camping":                   "Camping",
  "stade":                     "Stade",
  "hôpital":                   "Hôpital",
  "plage":                     "Plage",
  "lac":                       "Lac",
  "col":                       "Col",
};

const STREET_WORD = /(^|\s)(rue|avenue|boulevard|allee|chemin|impasse|place|route|passage|square|cite|villa|hameau|quai|cours|lieu dit)(\s|$)/;
const COUNTRY_ORDER: Record<string, number> = { fr: 0, be: 1, ch: 2, lu: 3, mc: 3, es: 4, it: 4, de: 4, nl: 5, gb: 6, pt: 6, at: 6, ie: 6, dk: 6, cz: 6, pl: 6, hr: 6, si: 6 };
const FAR_COUNTRY = 30;
const STOP_WORDS = new Set(["de", "du", "des", "d", "la", "le", "les", "l", "a", "au", "aux", "et", "en", "sur"]);
const ABBREVIATIONS: Record<string, string> = {
  av: "avenue", ave: "avenue", bd: "boulevard", bld: "boulevard", blvd: "boulevard",
  all: "allee", ch: "chemin", imp: "impasse", pl: "place", rte: "route",
  st: "saint", ste: "sainte",
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .map((w) => ABBREVIATIONS[w] ?? w)
    .join(" ");
}

const withoutArticle = (text: string) => text.replace(/^(le|la|les|l) /, "");

async function getJson(url: string, cacheSeconds: number): Promise<any> {
  try {
    const res = await fetch(url, {
      next: { revalidate: cacheSeconds },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function searchIgn(text: string, filter: string): Promise<Candidate[]> {
  // L'IGN refuse les textes de moins de 3 caractères ou commençant par un signe
  if (text.length < 3 || text.length > 200) return [];
  const data = await getJson(
    `https://data.geopf.fr/geocodage/completion/?text=${encodeURIComponent(text)}&maximumResponses=10&${filter}`,
    24 * 3600,
  );

  return (data?.results ?? []).flatMap((r: any): Candidate[] => {
    const base = { lat: r.y, lng: r.x, country: "fr" };
    const place = [r.zipcode, r.city].filter(Boolean).join(" ");

    if (r.country === "StreetAddress") {
      // Les communes viennent de MapTiler
      if (!r.street && r.kind !== "locality") return [];
      const kind: Kind = r.kind === "housenumber" ? "address" : "street";
      return [{
        ...base,
        name: r.fulltext.split(",")[0],
        subtitle: place,
        type: r.kind === "housenumber" ? "Adresse" : r.kind === "street" ? "Rue" : "Lieu",
        kind,
      }];
    }

    let type = (r.poiType ?? []).map((t: string) => IGN_POI[t]).find(Boolean);
    if (!type || r.poiType[0] === "héliport") return [];
    let name: string = r.names?.[0] ?? r.fulltext.split(",")[0];
    // Seul grand aéroport que l'IGN nomme sans le mot « aéroport »
    const isLyon = name === "Lyon Saint Exupéry";
    if (isLyon) name = "Aéroport de Lyon-Saint-Exupéry";
    if (type === "Aérodrome" && name.startsWith("Aéroport")) type = "Aéroport";
    return [{
      ...base,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      subtitle: place,
      type,
      kind: "poi",
      major: isLyon || r.classification <= 2,
    }];
  });
}

async function searchPostcode(postcode: string): Promise<Candidate[]> {
  const data = await getJson(
    `https://data.geopf.fr/geocodage/search?q=${postcode}&type=municipality&limit=${MAX_RESULTS}`,
    24 * 3600,
  );
  return (data?.features ?? [])
    .filter((f: any) => f.properties.postcode === postcode)
    .map((f: any): Candidate => ({
      name: f.properties.label,
      subtitle: [postcode, f.properties.context?.split(", ")[1]].filter(Boolean).join(", "),
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
      type: "Ville",
      kind: "city",
      country: "fr",
      major: true,
    }));
}

async function searchMapTiler(q: string, isAddress: boolean): Promise<Candidate[]> {
  const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
  if (!key) return [];

  const types = isAddress
    ? "address,road,municipality,municipal_district,locality,neighbourhood,place"
    : "municipality,municipal_district,joint_municipality,joint_submunicipality,locality,county,subregion,region,place";

  const data = await getJson(
    // Biais vers la France sans s'y limiter
    `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${key}&language=fr&limit=8&types=${types}&proximity=2.3,46.5`,
    0,
  );

  return (data?.features ?? []).map((f: any): Candidate => {
    const ctx: any[] = f.context ?? [];
    let { label, kind } = MAPTILER_TYPES[f.place_type?.[0]] ?? { label: "Lieu", kind: "street" as Kind };
    const find = (...prefixes: string[]) =>
      ctx.find((c) => prefixes.some((p) => c.id?.startsWith(p + ".")));
    const text = (c: any): string | undefined => c?.text_fr ?? c?.text;

    const countryCtx = find("country");
    const country: string = countryCtx?.country_code ?? "xx";
    const fullName: string = f.place_name_fr ?? f.place_name ?? "";
    const isStreetAddress = kind === "address";
    const name: string = isStreetAddress
      ? fullName.split(",")[0]
      : f.text_fr ?? f.text ?? "";
    // MapTiler classe aussi les rues entières parmi les adresses
    if (isStreetAddress && !f.address) { label = "Rue"; kind = "street"; }
    const city = isStreetAddress
      ? fullName.split(",")[1]?.trim()
      : kind === "city" ? undefined : text(find("municipality", "municipal_district", "locality"));

    return {
      name,
      subtitle: [city, isStreetAddress ? undefined : text(find("county")), country === "fr" ? undefined : text(countryCtx)]
        .filter((p, i, all) => p && p !== name && all.indexOf(p) === i)
        .join(", "),
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
      type: label,
      kind,
      country,
    };
  });
}

/** Part des mots saisis retrouvés dans le résultat, puis nature du lieu */
function score(c: Candidate, query: string, isAddress: boolean): number {
  const words = query.split(" ").filter((w) => !STOP_WORDS.has(w));
  const found = normalize(`${c.name} ${c.subtitle}`).split(" ");
  const isNumber = (w: string) => /^\d{1,4}$/.test(w);
  // Numéro ou type de voie inexact : la bonne ville passe avant une autre ville
  const weight = (w: string) => (isNumber(w) || STREET_WORD.test(w) ? 0.5 : 1);
  const total = words.reduce((sum, w) => sum + weight(w), 0);
  let matches = 0;
  words.forEach((w, i) => {
    if (found.includes(w)) matches += weight(w);
    // Un début de mot compte, surtout pour le dernier, encore en cours de saisie
    else if (!isNumber(w) && found.some((f) => f.startsWith(w))) matches += weight(w) * (i === words.length - 1 ? 0.95 : 0.8);
  });
  const coverage = total ? matches / total : 0;

  const byKind: Record<Kind, number> = isAddress
    ? { address: 40, street: 35, city: 20, region: 10, county: 10, poi: 15 }
    : { city: 20, region: 21, county: 15, poi: 18, address: 5, street: 5 };
  // Hors adresse, un lieu-dit homonyme ne doit pas passer devant une ville
  const exact = (isAddress || c.kind !== "street") && withoutArticle(normalize(c.name)) === withoutArticle(query);

  return coverage * 100
    + byKind[c.kind]
    + (exact ? 15 : 0)
    + (c.major ? 5 : 0)
    - (COUNTRY_ORDER[c.country] ?? FAR_COUNTRY);
}

function isSamePlace(a: Candidate, b: Candidate): boolean {
  if (withoutArticle(normalize(a.name)) !== withoutArticle(normalize(b.name))) return false;
  // Une ville, son département et son centre portent souvent le même nom
  const maxDegrees = a.kind === "city" || b.kind === "city" ? 0.2 : 0.02;
  return Math.abs(a.lat - b.lat) < maxDegrees && Math.abs(a.lng - b.lng) < maxDegrees;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 200);
  if (!q || q.length < 2) return NextResponse.json([]);

  let query = normalize(q);
  const isAirport = /^aeroport /.test(query);
  // L'aéroport de Roissy s'appelle officiellement Paris-Charles de Gaulle
  if (isAirport) query = query.replace(/\b(roissy|cdg)\b.*/, "charles de gaulle");
  const isAddress = /^\d+ /.test(query) || STREET_WORD.test(query);

  // MapTiler comprend mal les abréviations : « 25 av », « St Malo »
  const mapTilerQuery = isAddress ? query : q.replace(/(^|[\s-])st(e?)(?=[\s-])/gi, "$1saint$2");

  const sources = await Promise.all([
    searchIgn(query, "type=StreetAddress,PositionOfInterest"),
    isAirport ? searchIgn(query.replace("aeroport ", ""), `type=PositionOfInterest&poiType=${encodeURIComponent("aérodrome")}`) : [],
    /^\d{5}$/.test(query) ? searchPostcode(query) : [],
    searchMapTiler(mapTilerQuery, isAddress),
  ]);

  const ranked = sources
    .flat()
    .filter((c) => c.name && Number.isFinite(c.lat) && Number.isFinite(c.lng))
    .map((c) => ({ c, s: score(c, query, isAddress) + (isAirport && c.type === "Aéroport" ? 30 : 0) }))
    .sort((a, b) => b.s - a.s)
    .map(({ c }) => c);

  const results: Candidate[] = [];
  for (const c of ranked) {
    if (results.length === MAX_RESULTS) break;
    if (!results.some((r) => isSamePlace(r, c))) results.push(c);
  }

  return NextResponse.json(
    results.map(({ name, subtitle, lat, lng, type }) => ({ name, subtitle, lat, lng, type })),
  );
}
