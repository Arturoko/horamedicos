import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Professional } from "@/lib/types";

export const metadata = { title: "Profesionales · Hora Médico" };

export default function ProfesionalesPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Profesionales</h1>
      <p className="mt-1 text-slate-600">Elige con quién quieres atenderte.</p>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando profesionales…</p>}>
        <ProfessionalList />
      </Suspense>
    </div>
  );
}

async function ProfessionalList() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("professionals")
    .select("id, full_name, specialty, bio")
    .order("specialty")
    .returns<Professional[]>();

  if (error) {
    return <p className="mt-6 text-red-700">No pudimos cargar los profesionales. Intenta más tarde.</p>;
  }
  if (!data?.length) {
    return <p className="mt-6 text-slate-500">Aún no hay profesionales disponibles.</p>;
  }

  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((p) => (
        <li key={p.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-teal-700">{p.specialty}</p>
          <h2 className="mt-1 text-lg font-semibold">{p.full_name}</h2>
          {p.bio && <p className="mt-1 flex-1 text-sm text-slate-600">{p.bio}</p>}
          <Link
            href={`/profesionales/${p.id}`}
            className="mt-4 inline-block self-start rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Ver horas
          </Link>
        </li>
      ))}
    </ul>
  );
}
