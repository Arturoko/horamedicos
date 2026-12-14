/** Distancia en kilómetros entre dos puntos (fórmula de haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** Ciudad para buscar: la que cargó la clínica o, si no hay, su comuna. */
export function clinicCity(c: { city?: string | null; commune?: string | null }) {
  return (c.city || c.commune || "").trim();
}

/** Lee una coordenada de un formulario. Devuelve null si viene vacía y NaN si no es válida. */
export function parseCoord(raw: string, max: number) {
  if (!raw.trim()) return null;
  const n = Number(raw.trim().replace(",", "."));
  return Number.isFinite(n) && Math.abs(n) <= max ? n : NaN;
}
