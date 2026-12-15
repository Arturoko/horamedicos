"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_BUCKET, PHOTO_MAX_BYTES, PHOTO_TYPES } from "@/lib/photo";

export type PhotoResult = { ok: boolean; message: string };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function refresh(id: string) {
  revalidatePath(`/panel/agenda/${id}`);
  revalidatePath(`/profesionales/${id}`);
  revalidatePath("/profesionales");
  revalidatePath("/clinicas/[slug]", "page");
}

export async function uploadProfessionalPhoto(
  fd: FormData,
): Promise<PhotoResult> {
  const id = String(fd.get("professional_id") ?? "");
  const file = fd.get("photo");
  if (!UUID_RE.test(id))
    return { ok: false, message: "No encontramos al médico." };
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, message: "Elige una foto." };
  if (!PHOTO_TYPES.includes(file.type))
    return { ok: false, message: "La foto debe ser JPG, PNG o WebP." };
  if (file.size > PHOTO_MAX_BYTES)
    return { ok: false, message: "La foto pesa más de 2 MB." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user)
    return { ok: false, message: "Tu sesión expiró. Vuelve a ingresar." };

  const { data: pro } = await supabase
    .from("professionals")
    .select("photo_path")
    .eq("id", id)
    .maybeSingle();
  const path = `${id}/${Date.now()}.${EXT[file.type]}`;
  const { error: upErr } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });
  if (upErr)
    return {
      ok: false,
      message: "No se pudo subir la foto. ¿Tienes permiso sobre este médico?",
    };

  const { data: saved, error } = await supabase
    .from("professionals")
    .update({ photo_path: path })
    .eq("id", id)
    .select("id");
  if (error || !saved?.length) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return { ok: false, message: "No se pudo guardar la foto en el perfil." };
  }
  if (pro?.photo_path && pro.photo_path !== path) {
    await supabase.storage.from(PHOTO_BUCKET).remove([pro.photo_path]);
  }
  refresh(id);
  return { ok: true, message: "Foto guardada. Ya se ve en el perfil público." };
}

export async function removeProfessionalPhoto(
  fd: FormData,
): Promise<PhotoResult> {
  const id = String(fd.get("professional_id") ?? "");
  if (!UUID_RE.test(id))
    return { ok: false, message: "No encontramos al médico." };
  const supabase = await createClient();
  const { data: pro } = await supabase
    .from("professionals")
    .select("photo_path")
    .eq("id", id)
    .maybeSingle();
  const { data: saved, error } = await supabase
    .from("professionals")
    .update({ photo_path: null })
    .eq("id", id)
    .select("id");
  if (error || !saved?.length)
    return { ok: false, message: "No se pudo quitar la foto." };
  if (pro?.photo_path)
    await supabase.storage.from(PHOTO_BUCKET).remove([pro.photo_path]);
  refresh(id);
  return { ok: true, message: "Foto quitada." };
}
