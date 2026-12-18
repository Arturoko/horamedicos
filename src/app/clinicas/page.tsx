import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Clinic } from "@/lib/types";
import { loadClinicPoints, sameCity } from "@/lib/clinic-search";
import { clinicCity } from "@/lib/geo";
import { NearbyClinics } from "@/components/nearby-clinics";
import { inputClass } from "@/components/ui";
import { clinicImageUrl } from "@/lib/photo";

export const metadata = { title: "Clínicas · HoraMédicos" };

export default function ClinicasPage({ searchParams }: PageProps<"/clinicas">) {
  return (
    <div>
      <p className="eyebrow">Red de atención</p>
      <h1 className="page-title mt-1">Clínicas</h1>
      <p className="mt-1 text-slate-600">Elige una clínica para ver sus especialistas.</p>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando clínicas…</p>}>
        <ClinicList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ClinicList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const ciudad = typeof sp.ciudad === "string" ? sp.ciudad.trim() : "";
  const supabase = await createClient();
  const [{ data, error }, { points, cities }] = await Promise.all([
    supabase
      .from("clinics")
      .select("id, name, slug, address, commune, city, phone, description, active, logo_path, professionals(count)")
      .eq("active", true)
      .order("name")
      .returns<(Clinic & { professionals: { count: number }[] })[]>(),
    loadClinicPoints(),
  ]);

  if (error) return <p className="mt-6 text-red-700">No pudimos cargar las clínicas.</p>;
  if (!data?.length) return <p className="mt-6 text-slate-500">Aún no hay clínicas.</p>;
  const list = ciudad ? data.filter((c) => sameCity(clinicCity(c), ciudad)) : data;

  return (
    <>
    <div className="card mt-6 flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
      <form className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-sm font-medium text-slate-700">
          Ciudad
          <select name="ciudad" defaultValue={ciudad} className={`${inputClass} w-56`}>
            <option value="">Todas</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-secondary">Filtrar</button>
      </form>
      <div className="sm:max-w-md">
        <NearbyClinics clinics={points} />
      </div>
    </div>
    {!list.length && <p className="mt-6 text-slate-500">No hay clínicas en {ciudad} todavía.</p>}
    <ul className="stagger mt-8 grid gap-5 sm:grid-cols-2">
      {list.map((c) => (
        <li key={c.id} className="group card card-hover flex flex-col p-6">
          <div className="flex items-center gap-3">
            {clinicImageUrl(c.logo_path) ? (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={clinicImageUrl(c.logo_path)!} alt="" className="h-full w-full object-contain p-1" />
              </span>
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100 transition-all duration-300 group-hover:bg-teal-600 group-hover:text-white">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M10 10h4M12 8v4" /></svg>
              </span>
            )}
            <h2 className="text-lg font-semibold">{c.name}</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {[c.address, c.commune, c.city && c.city !== c.commune ? c.city : null].filter(Boolean).join(", ")}
          </p>
          {c.description && <p className="mt-2 text-sm text-slate-600">{c.description}</p>}
          <Link
            href={`/clinicas/${c.slug}`}
            className="btn btn-primary mt-5 self-start"
          >
            Ver especialistas ({c.professionals[0]?.count ?? 0})
          </Link>
        </li>
      ))}
    </ul>
    </>
  );
}
