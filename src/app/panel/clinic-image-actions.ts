"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CLINIC_IMAGE_BUCKET, PHOTO_TYPES } from "@/lib/photo";
import type { ImageResult } from "@/components/image-uploader";

const MAX_BYTES = 3 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

type Kind = "logo" | "portada";
const COLUMN = { logo: "logo_path", portada: "cover_path" } as const;
const NAME = { logo: "El logo", portada: "La foto de portada" } as const;

async function refresh(id: string) {
  revalidatePath(`/panel/clinica/${id}`);
  revalidatePath("/clinicas/[slug]", "page");
  revalidatePath("/clinicas");
}

async function save(kind: Kind, fd: FormData): Promise<ImageResult> {
  const id = String(fd.get("clinic_id") ?? "");
  const file = fd.get("photo");
  if (!UUID_RE.test(id)) return { ok: false, message: "No encontramos la clínica." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Elige una imagen." };
  if (!PHOTO_TYPES.includes(file.type)) return { ok: false, message: "La imagen debe ser JPG, PNG o WebP." };
  if (file.size > MAX_BYTES) return { ok: false, message: "La imagen pesa más de 3 MB." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "Tu sesión expiró. Vuelve a ingresar." };

  const column = COLUMN[kind];
  const { data: clinic } = await supabase.from("clinics").select(column).eq("id", id).maybeSingle();
  const old = (clinic as Record<string, string | null> | null)?.[column] ?? null;

  const path = `${id}/${kind}-${Date.now()}.${EXT[file.type]}`;
  const { error: upErr } = await supabase.storage
    .from(CLINIC_IMAGE_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (upErr) return { ok: false, message: "No se pudo subir la imagen. ¿Administras esta clínica?" };

  const { data: saved, error } = await supabase.from("clinics").update({ [column]: path }).eq("id", id).select("id");
  if (error || !saved?.length) {
    await supabase.storage.from(CLINIC_IMAGE_BUCKET).remove([path]);
    return { ok: false, message: "No se pudo guardar la imagen en la clínica." };
  }
  if (old && old !== path) await supabase.storage.from(CLINIC_IMAGE_BUCKET).remove([old]);
  await refresh(id);
  return {
    ok: true,
    message: `${NAME[kind]} quedó ${kind === "logo" ? "guardado" : "guardada"}. Ya se ve en la página de la clínica.`,
  };
}

async function drop(kind: Kind, fd: FormData): Promise<ImageResult> {
  const id = String(fd.get("clinic_id") ?? "");
  if (!UUID_RE.test(id)) return { ok: false, message: "No encontramos la clínica." };
  const supabase = await createClient();
  const column = COLUMN[kind];
  const { data: clinic } = await supabase.from("clinics").select(column).eq("id", id).maybeSingle();
  const old = (clinic as Record<string, string | null> | null)?.[column] ?? null;
  const { data: saved, error } = await supabase.from("clinics").update({ [column]: null }).eq("id", id).select("id");
  if (error || !saved?.length) return { ok: false, message: "No se pudo quitar la imagen." };
  if (old) await supabase.storage.from(CLINIC_IMAGE_BUCKET).remove([old]);
  await refresh(id);
  return { ok: true, message: kind === "logo" ? "Logo quitado." : "Foto de portada quitada." };
}

export async function uploadClinicLogo(fd: FormData) {
  return save("logo", fd);
}
export async function removeClinicLogo(fd: FormData) {
  return drop("logo", fd);
}
export async function uploadClinicCover(fd: FormData) {
  return save("portada", fd);
}
export async function removeClinicCover(fd: FormData) {
  return drop("portada", fd);
}
