/** Identifiant de ville gardé 7 jours (assez court pour oublier une réponse vide accidentelle). */
export const CITY_CACHE_SECONDS = 7 * 24 * 3600;

/** Appels hôtels : abandon après 12 s, réponses gardées 1 h par défaut pour économiser le quota RapidAPI. */
export const fetchOpts = (revalidate = 3600) => ({
  signal: AbortSignal.timeout(12_000),
  next: { revalidate },
});
