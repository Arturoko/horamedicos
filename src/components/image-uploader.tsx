"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export type ImageResult = { ok: boolean; message: string };

const MAX_ZOOM = 3;

type Crop = {
  bmp: ImageBitmap;
  url: string;
  zoom: number;
  x: number;
  y: number;
};

type Box = { w: number; h: number };

function scaleOf(c: Pick<Crop, "bmp" | "zoom">, box: Box) {
  return Math.max(box.w / c.bmp.width, box.h / c.bmp.height) * c.zoom;
}

/** Mantiene la imagen cubriendo todo el recuadro. */
function clamp(c: Crop, box: Box): Crop {
  const s = scaleOf(c, box);
  return {
    ...c,
    x: Math.min(0, Math.max(box.w - c.bmp.width * s, c.x)),
    y: Math.min(0, Math.max(box.h - c.bmp.height * s, c.y)),
  };
}

async function toFile(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png") {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
  if (!blob) return null;
  return new File([blob], type === "image/png" ? "imagen.png" : "imagen.jpg", { type });
}

/** Recorta lo que se ve en el recuadro y lo guarda como JPG. */
async function renderCrop(c: Crop, box: Box, outWidth: number) {
  const s = scaleOf(c, box);
  const sw = box.w / s;
  const sh = box.h / s;
  const w = Math.round(Math.min(outWidth, sw));
  const h = Math.round((w * box.h) / box.w);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c.bmp, -c.x / s, -c.y / s, sw, sh, 0, 0, w, h);
  return toFile(canvas, "image/jpeg");
}

/** Achica la imagen completa (sin recortar) y la guarda como PNG, para no perder la transparencia de un logo. */
async function renderFit(bmp: ImageBitmap, max: number) {
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * k));
  canvas.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return toFile(canvas, "image/png");
}

export type ImageUploaderTexts = {
  pick: string;
  change: string;
  remove: string;
  empty: string;
  hint: string;
  cropTitle: string;
  save: string;
  alt: string;
};

export function ImageUploader({
  fields,
  currentUrl,
  upload,
  remove,
  mode = "crop",
  aspect = 1,
  viewWidth = 256,
  outWidth = 640,
  previewClass = "h-24 w-24 rounded-3xl",
  previewFit = "cover",
  texts,
}: {
  /** Campos ocultos que viajan con la imagen (por ejemplo, el id). */
  fields: Record<string, string>;
  currentUrl: string | null;
  upload: (fd: FormData) => Promise<ImageResult>;
  remove: (fd: FormData) => Promise<ImageResult>;
  /** crop: se encuadra y recorta. fit: se guarda entera, achicada. */
  mode?: "crop" | "fit";
  /** Ancho dividido por alto del recorte. */
  aspect?: number;
  viewWidth?: number;
  outWidth?: number;
  previewClass?: string;
  previewFit?: "cover" | "contain";
  texts: ImageUploaderTexts;
}) {
  const box: Box = { w: viewWidth, h: Math.round(viewWidth / aspect) };
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ id: number; px: number; py: number } | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [msg, setMsg] = useState<ImageResult | null>(null);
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
    for (const [k, v] of Object.entries(fields)) fd.set(k, v);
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
    let bmp: ImageBitmap;
    try {
      bmp = await createImageBitmap(picked);
    } catch {
      setMsg({ ok: false, message: "No pudimos abrir esa imagen. Prueba con un JPG o PNG." });
      return;
    }
    if (mode === "fit") {
      const file = await renderFit(bmp, outWidth);
      if (!file) {
        setMsg({ ok: false, message: "No se pudo preparar la imagen." });
        return;
      }
      setPreview(URL.createObjectURL(file));
      send(upload, file);
      return;
    }
    const s = Math.max(box.w / bmp.width, box.h / bmp.height);
    setCrop({
      bmp,
      url: URL.createObjectURL(picked),
      zoom: 1,
      x: (box.w - bmp.width * s) / 2,
      y: (box.h - bmp.height * s) / 2,
    });
  }

  function setZoom(zoom: number) {
    if (!crop) return;
    const k = scaleOf({ ...crop, zoom }, box) / scaleOf(crop, box);
    const mx = box.w / 2;
    const my = box.h / 2;
    setCrop(clamp({ ...crop, zoom, x: mx - (mx - crop.x) * k, y: my - (my - crop.y) * k }, box));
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
    setCrop(clamp({ ...crop, x: crop.x + dx, y: crop.y + dy }, box));
  }
  function onPointerUp() {
    drag.current = null;
  }
  function onWheel(e: React.WheelEvent) {
    if (!crop) return;
    setZoom(Math.min(MAX_ZOOM, Math.max(1, crop.zoom - e.deltaY * 0.002)));
  }
  function nudge(dx: number, dy: number) {
    if (crop) setCrop(clamp({ ...crop, x: crop.x + dx, y: crop.y + dy }, box));
  }

  async function save() {
    if (!crop) return;
    const file = await renderCrop(crop, box, outWidth);
    if (!file) {
      setMsg({ ok: false, message: "No se pudo preparar la imagen." });
      return;
    }
    setPreview(URL.createObjectURL(file));
    setCrop(null);
    send(upload, file);
  }

  if (crop) {
    const s = scaleOf(crop, box);
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-700">{texts.cropTitle}</p>
        <div
          role="application"
          aria-label="Arrastra para mover la imagen. Usa las flechas del teclado para moverla."
          tabIndex={0}
          className="relative max-w-full cursor-grab touch-none overflow-hidden rounded-3xl bg-slate-900 ring-1 ring-slate-300 select-none focus-visible:outline-2 focus-visible:outline-teal-500 active:cursor-grabbing"
          style={{ width: box.w, height: box.h }}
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
            style={{ left: crop.x, top: crop.y, width: crop.bmp.width * s, height: crop.bmp.height * s }}
          />
          <span className="pointer-events-none absolute inset-0 rounded-3xl ring-2 ring-white/70 ring-inset" aria-hidden />
        </div>
        <label className="flex max-w-full items-center gap-3 text-sm text-slate-600" style={{ width: box.w }}>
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
        <p className="text-xs text-slate-500">Arrastra la imagen para centrarla y usa la barra para acercarla.</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={save}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            {texts.save}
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
      <span
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-slate-100 ring-1 ring-slate-200 ${previewClass}`}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shown}
            alt={texts.alt}
            className={`h-full w-full ${previewFit === "contain" ? "object-contain p-2" : "object-cover"}`}
          />
        ) : (
          <span className="px-2 text-center text-xs text-slate-500">{texts.empty}</span>
        )}
        {pending && <span className="absolute inset-0 animate-pulse bg-white/60" aria-hidden />}
      </span>
      <div className="space-y-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPick} />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => input.current?.click()}
            className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
          >
            {pending ? "Guardando…" : currentUrl ? texts.change : texts.pick}
          </button>
          {currentUrl && !pending && (
            <button
              type="button"
              onClick={() => send(remove)}
              className="cursor-pointer rounded-lg px-2 py-1.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
            >
              {texts.remove}
            </button>
          )}
        </div>
        <p className="max-w-xs text-xs text-slate-500">{texts.hint}</p>
        {msg && (
          <p className={`text-sm ${msg.ok ? "text-teal-700" : "text-red-700"}`} role="status">
            {msg.message}
          </p>
        )}
      </div>
    </div>
  );
}
