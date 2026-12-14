"use client";

import { useState } from "react";
import Link from "next/link";
import { distanceKm } from "@/lib/geo";

export type ClinicPoint = {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  place: string;
  latitude: number | null;
  longitude: number | null;
};

const RADIUS_KM = 30;

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; msg: string }
  | { kind: "done"; list: (ClinicPoint & { km: number })[]; near: boolean };

/** Busca clínicas cercanas con la ubicación del teléfono. La ubicación no sale del dispositivo. */
export function NearbyClinics({ clinics, light = false }: { clinics: ClinicPoint[]; light?: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const located = clinics.filter((c) => c.latitude != null && c.longitude != null);

  function search() {
    if (!("geolocation" in navigator)) {
      setState({ kind: "error", msg: "Tu navegador no permite usar la ubicación. Elige tu ciudad." });
      return;
    }
    setState({ kind: "loading" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const list = located
          .map((c) => ({ ...c, km: distanceKm(coords.latitude, coords.longitude, c.latitude!, c.longitude!) }))
          .sort((a, b) => a.km - b.km);
        const near = list.filter((c) => c.km <= RADIUS_KM);
        setState({ kind: "done", list: near.length ? near : list.slice(0, 3), near: near.length > 0 });
      },
      (err) =>
        setState({
          kind: "error",
          msg:
            err.code === err.PERMISSION_DENIED
              ? "No diste permiso para usar tu ubicación. Puedes elegir tu ciudad."
              : "No pudimos obtener tu ubicación. Puedes elegir tu ciudad.",
        }),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  }

  const muted = light ? "text-teal-50/90" : "text-slate-600";
  return (
    <div>
      <button
        type="button"
        onClick={search}
        disabled={state.kind === "loading"}
        className={`btn ${light ? "btn-light" : "btn-secondary"} gap-2`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.5" r="2.5" />
        </svg>
        {state.kind === "loading" ? "Buscando…" : "Clínicas cerca de mí"}
      </button>

      {state.kind === "error" && <p className={`mt-2 text-sm ${muted}`}>{state.msg}</p>}
      {state.kind === "done" &&
        (state.list.length === 0 ? (
          <p className={`mt-2 text-sm ${muted}`}>
            Las clínicas aún no han cargado su ubicación. Por ahora, busca por ciudad.
          </p>
        ) : (
          <div className="mt-3">
            <p className={`text-sm ${muted}`}>
              {state.near
                ? `Clínicas a menos de ${RADIUS_KM} km de ti:`
                : `No hay clínicas a menos de ${RADIUS_KM} km. Estas son las más cercanas:`}
            </p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {state.list.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/clinicas/${c.slug}`}
                    className="card card-hover flex items-center justify-between gap-3 p-3 text-slate-800"
                  >
                    <span>
                      <span className="block font-semibold">{c.name}</span>
                      <span className="block text-sm text-slate-500">
                        {[c.address, c.place].filter(Boolean).join(", ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-teal-700 tabular-nums">
                      {c.km < 1 ? "< 1 km" : `${c.km.toFixed(c.km < 10 ? 1 : 0)} km`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      <p className={`mt-2 text-xs ${light ? "text-teal-100/70" : "text-slate-400"}`}>
        Tu ubicación se usa solo en tu teléfono para ordenar las clínicas; no la guardamos.
      </p>
    </div>
  );
}

/** Botón del panel: llena latitud y longitud con la ubicación del dispositivo. */
export function UseMyLocation() {
  const [msg, setMsg] = useState("");
  function fill(e: React.MouseEvent<HTMLButtonElement>) {
    const form = e.currentTarget.form;
    if (!form || !("geolocation" in navigator)) return setMsg("Este navegador no permite usar la ubicación.");
    setMsg("Buscando…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        (form.elements.namedItem("latitude") as HTMLInputElement).value = coords.latitude.toFixed(6);
        (form.elements.namedItem("longitude") as HTMLInputElement).value = coords.longitude.toFixed(6);
        setMsg("Listo. Revisa y guarda los datos.");
      },
      () => setMsg("No se pudo obtener la ubicación."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={fill} className="text-sm font-medium text-teal-700 hover:underline">
        Usar la ubicación de este dispositivo
      </button>
      {msg && <span className="text-xs text-slate-500">{msg}</span>}
    </span>
  );
}
