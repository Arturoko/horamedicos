"use client";

import type { PhotoResult } from "@/app/panel/photo-actions";
import { ImageUploader } from "@/components/image-uploader";

/** Foto del médico: cuadrada, se encuadra antes de guardarla. */
export function PhotoUploader({
  professionalId,
  currentUrl,
  upload,
  remove,
}: {
  professionalId: string;
  currentUrl: string | null;
  upload: (fd: FormData) => Promise<PhotoResult>;
  remove: (fd: FormData) => Promise<PhotoResult>;
}) {
  return (
    <ImageUploader
      fields={{ professional_id: professionalId }}
      currentUrl={currentUrl}
      upload={upload}
      remove={remove}
      texts={{
        pick: "Subir foto",
        change: "Cambiar foto",
        remove: "Quitar foto",
        empty: "Sin foto",
        hint: "JPG, PNG o WebP. Después de elegirla, podrás centrarla y acercarla.",
        cropTitle: "Encuadra tu foto",
        save: "Guardar foto",
        alt: "Tu foto",
      }}
    />
  );
}
