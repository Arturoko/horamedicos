/** Formato aceptado: sin puntos, con guion y dígito verificador. Ej: 12345678-5 o 9876543-K. */
export const RUT_PATTERN = /^(\d{7,8})-([\dkK])$/;

/** Dígito verificador de un RUT chileno (módulo 11). */
export function rutDv(body: string): string {
  let sum = 0;
  let factor = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const dv = 11 - (sum % 11);
  return dv === 11 ? "0" : dv === 10 ? "K" : String(dv);
}

/** Devuelve el RUT normalizado (K mayúscula) si es válido, o null. */
export function normalizeRut(value: string): string | null {
  const match = RUT_PATTERN.exec(value.trim());
  if (!match) return null;
  const [, body, dv] = match;
  if (Number(body) === 0) return null;
  return rutDv(body) === dv.toUpperCase() ? `${body}-${dv.toUpperCase()}` : null;
}
