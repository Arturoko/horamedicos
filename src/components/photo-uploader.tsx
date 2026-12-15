"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PhotoResult } from "@/app/panel/photo-actions";

const OUT = 640; // lado de la foto guardada, en píxeles
const VIEW = 256; // lado del recuadro de encuadre en pantalla
const MAX_ZOOM = 3;

type Crop = {
  bmp: ImageBitmap;
  url: string;
  zoom: number;
  x: number;
  y: number;
};

function scaleOf(c: Pick<Crop, "bmp" | "zoom">) {
  return (VIEW / Math.min(c.bmp.width, c.bmp.height)) * c.zoom;
}

/** Mantiene la imagen cubriendo todo el recuadro. */
function clamp(c: Crop): Crop {
  const s = scaleOf(c);
  const minX = VIEW - c.bmp.width * s;
  const minY = VIEW - c.bmp.height * s;
  return {
    ...c,
    x: Math.min(0, Math.max(minX, c.x)),
    y: Math.min(0, Math.max(minY, c.y)),
  };
}

async function render(c: Crop): Promise<File | null> {
  const s = scaleOf(c);
  const side = VIEW / s;
  const out = Math.round(Math.min(OUT, side));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c.bmp, -c.x / s, -c.y / s, side, side, 0, 0, out, out);
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/jpeg", 0.88),
  );
  return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : null;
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
  const drag = useRef<{ id: number; px: number; py: number } | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [msg, setMsg] = useState<PhotoResult | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const shown = preview ?? currentUrl;

  useEffect(() => {
    const u = crop?.url;
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [crop?.url]);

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
    try {
      const bmp = await createImageBitmap(picked);
      const s = VIEW / Math.min(bmp.width, bmp.height);
      setCrop({
        bmp,
        url: URL.createObjectURL(picked),
        zoom: 1,
        x: (VIEW - bmp.width * s) / 2,
        y: (VIEW - bmp.height * s) / 2,
      });
    } catch {
      setMsg({
        ok: false,
        message: "No pudimos abrir esa imagen. Prueba con una foto JPG o PNG.",
      });
    }
  }

  function setZoom(zoom: number) {
    if (!crop) return;
    const old = scaleOf(crop);
    const next = scaleOf({ ...crop, zoom });
    const k = next / old;
    const mid = VIEW / 2;
    setCrop(
      clamp({
        ...crop,
        zoom,
        x: mid - (mid - crop.x) * k,
        y: mid - (mid - crop.y) * k,
      }),
    );
  }

  function onPointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, px: e.clientX, py: e.clientY };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !crop) return;
    const dx = e.clientX - d.px;
    const dy = e.clientY - d.py;
    drag.current = { ...d, px: e.clientX, py: e.clientY };
    setCrop(clamp({ ...crop, x: crop.x + dx, y: crop.y + dy }));
  }
  function onPointerUp() {
    drag.current = null;
  }
  function onWheel(e: React.WheelEvent) {
    if (!crop) return;
    setZoom(Math.min(MAX_ZOOM, Math.max(1, crop.zoom - e.deltaY * 0.002)));
  }
  function nudge(dx: number, dy: number) {
    if (crop) setCrop(clamp({ ...crop, x: crop.x + dx, y: crop.y + dy }));
  }

  async function save() {
    if (!crop) return;
    const file = await render(crop);
    if (!file) {
      setMsg({ ok: false, message: "No se pudo preparar la foto." });
      return;
    }
    setPreview(URL.createObjectURL(file));
    setCrop(null);
    send(upload, file);
  }

  if (crop) {
    const s = scaleOf(crop);
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-700">Encuadra tu foto</p>
        <div
          role="application"
          aria-label="Arrastra para mover la foto. Usa las flechas del teclado para moverla."
          tabIndex={0}
          className="relative cursor-grab touch-none overflow-hidden rounded-3xl bg-slate-900 ring-1 ring-slate-300 select-none focus-visible:outline-2 focus-visible:outline-teal-500 active:cursor-grabbing"
          style={{ width: VIEW, height: VIEW }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 20 : 5;
            if (e.key === "ArrowLeft") nudge(step, 0);
            else if (e.key === "ArrowRight") nudge(-step, 0);
            else if (e.key === "ArrowUp") nudge(0, step);
            else if (e.key === "ArrowDown") nudge(0, -step);
            else return;
            e.preventDefault();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={crop.url}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{
              left: crop.x,
              top: crop.y,
              width: crop.bmp.width * s,
              height: crop.bmp.height * s,
            }}
          />
          <span
            className="pointer-events-none absolute inset-0 rounded-3xl ring-2 ring-white/70 ring-inset"
            aria-hidden
          />
        </div>
        <label
          className="flex items-center gap-3 text-sm text-slate-600"
          style={{ width: VIEW }}
        >
          <span aria-hidden>−</span>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={crop.zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-teal-600"
            aria-label="Acercar o alejar"
          />
          <span aria-hidden>+</span>
        </label>
        <p className="text-xs text-slate-500">
          Arrastra la foto para centrarla y usa la barra para acercarla.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={save}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            Guardar foto
          </button>
          <button
            type="button"
            onClick={() => setCrop(null)}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
          >
            Cancelar
          </button>
        </div>
      </div>
    );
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
          JPG, PNG o WebP. Después de elegirla, podrás centrarla y acercarla.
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
