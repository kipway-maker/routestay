/** Date du jour chez l'utilisateur, "AAAA-MM-JJ" (toISOString donnerait la date UTC, en retard la nuit). */
export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
