/** Appels hôtels : abandon après 12 s, réponses gardées 1 h pour économiser le quota RapidAPI. */
export const fetchOpts = () => ({
  signal: AbortSignal.timeout(12_000),
  next: { revalidate: 3600 },
});
