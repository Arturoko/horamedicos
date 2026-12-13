import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Clinic } from "@/lib/types";

export const metadata = { title: "Clínicas · Hora Médico" };

export default function ClinicasPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Clínicas</h1>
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
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {data.map((c) => (
        <li key={c.id} className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">{c.name}</h2>
          <p className="text-sm text-slate-500">
            {[c.address, c.commune].filter(Boolean).join(", ")}
          </p>
          {c.description && <p className="mt-2 text-sm text-slate-600">{c.description}</p>}
          <Link
            href={`/clinicas/${c.slug}`}
            className="mt-4 inline-block rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Ver especialistas ({c.professionals[0]?.count ?? 0})
          </Link>
        </li>
      ))}
    </ul>
  );
}
