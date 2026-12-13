import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Clinic } from "@/lib/types";

export const metadata = { title: "Clínicas · Hora Médico" };

export default function ClinicasPage() {
  return (
    <div>
      <p className="eyebrow">Red de atención</p>
      <h1 className="page-title mt-1">Clínicas</h1>
      <p className="mt-1 text-slate-600">Elige una clínica para ver sus especialistas.</p>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando clínicas…</p>}>
        <ClinicList />
      </Suspense>
    </div>
  );
}

async function ClinicList() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clinics")
    .select("id, name, slug, address, commune, phone, description, active, professionals(count)")
    .eq("active", true)
    .order("name")
    .returns<(Clinic & { professionals: { count: number }[] })[]>();

  if (error) return <p className="mt-6 text-red-700">No pudimos cargar las clínicas.</p>;
  if (!data?.length) return <p className="mt-6 text-slate-500">Aún no hay clínicas.</p>;

  return (
    <ul className="stagger mt-8 grid gap-5 sm:grid-cols-2">
      {data.map((c) => (
        <li key={c.id} className="group card card-hover flex flex-col p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100 transition-all duration-300 group-hover:bg-teal-600 group-hover:text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M10 10h4M12 8v4" /></svg>
            </span>
            <h2 className="text-lg font-semibold">{c.name}</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {[c.address, c.commune].filter(Boolean).join(", ")}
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
  );
}
