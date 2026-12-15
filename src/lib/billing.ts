const TZ = "America/Santiago";

export const PAYMENT_METHODS = [
  ["transferencia", "Transferencia"],
  ["efectivo", "Efectivo"],
  ["tarjeta", "Tarjeta"],
  ["otro", "Otro"],
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number][0];

export function methodLabel(m: string | null) {
  return PAYMENT_METHODS.find(([k]) => k === m)?.[1] ?? null;
}

const CLP = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
export function clp(n: number) {
  return CLP.format(n);
}

/** Hoy en Chile, AAAA-MM-DD. */
export function todayCL() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

/** Mes como AAAA-MM; si no es válido, el mes actual en Chile. */
export function monthKey(v: unknown) {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : todayCL().slice(0, 7);
}

export function shiftMonth(key: string, n: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  const s = new Intl.DateTimeFormat("es-CL", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** 2026-12-05 -> 5 dic 2026 */
export function shortDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(".", "");
}

/** Monto escrito como "$45.000", "45000" o "45.000". */
export function parseAmount(v: string) {
  const digits = v.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) && n <= 1_000_000_000 ? n : null;
}
