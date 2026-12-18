export const PHOTO_BUCKET = "fotos-medicos";
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Dirección pública de la foto de un médico, o null si no tiene. */
export function photoUrl(path?: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

/** Iniciales para el avatar (sin el "Dr." o "Dra." del comienzo). */
export function initials(name: string) {
  return name
    .replace(/^(dra?\.?|dr\.?)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

export const CLINIC_IMAGE_BUCKET = "imagenes-clinicas";

/** Dirección pública del logo o la portada de una clínica, o null si no tiene. */
export function clinicImageUrl(path?: string | null) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${CLINIC_IMAGE_BUCKET}/${path}`;
}
