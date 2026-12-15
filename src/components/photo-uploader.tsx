"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PhotoResult } from "@/app/panel/photo-actions";

const SIDE = 640;

/** Recorta al centro en cuadrado y reduce a 640 px, para que suba rápido desde el teléfono. */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const side = Math.min(bmp.width, bmp.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(SIDE, side);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(
      bmp,
      (bmp.width - side) / 2,
      (bmp.height - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const blob = await new Promise<Blob | null>((r) =>
      canvas.toBlob(r, "image/jpeg", 0.85),
    );
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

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
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [msg, setMsg] = useState<PhotoResult | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const shown = preview ?? currentUrl;

  function send(action: typeof upload, file?: File) {
    const fd = new FormData();
    fd.set("professional_id", professionalId);
    if (file) fd.set("photo", file);
    start(async () => {
      const res = await action(fd);
      setMsg(res);
      if (!res.ok) setPreview(null);
      router.refresh();
    });
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setMsg({ ok: false, message: "Elige un archivo de imagen." });
      return;
    }
    setMsg(null);
    const small = await shrink(picked);
    setPreview(URL.createObjectURL(small));
    send(upload, small);
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-slate-100 ring-1 ring-slate-200">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt="Tu foto"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="px-2 text-center text-xs text-slate-500">
            Sin foto
          </span>
        )}
        {pending && (
          <span
            className="absolute inset-0 animate-pulse bg-white/60"
            aria-hidden
          />
        )}
      </span>
      <div className="space-y-2">
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={onPick}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => input.current?.click()}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
          >
            {pending
              ? "Guardando…"
              : currentUrl
                ? "Cambiar foto"
                : "Subir foto"}
          </button>
          {currentUrl && !pending && (
            <button
              type="button"
              onClick={() => send(remove)}
              className="cursor-pointer rounded-lg px-2 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
            >
              Quitar foto
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500">
          JPG, PNG o WebP. Se recorta al centro en cuadrado.
        </p>
        {msg && (
          <p
            className={`text-sm ${msg.ok ? "text-teal-700" : "text-red-700"}`}
            role="status"
          >
            {msg.message}
          </p>
        )}
      </div>
    </div>
  );
}
