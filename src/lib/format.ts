const TZ = "America/Santiago";

export function formatDay(iso: string) {
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(iso));
}

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDateTime(iso: string) {
  return `${formatDay(iso)}, ${formatTime(iso)}`;
}

/** Clave de día (AAAA-MM-DD) en hora de Chile, para agrupar horas por día. */
export function dayKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
}

/** Fecha corta con año, ej: "12 de diciembre de 2026". */
export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-CL", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(
    new Date(iso),
  );
}
