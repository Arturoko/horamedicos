import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PROFESSIONAL_SELECT, type Clinic, type Professional } from "@/lib/types";
import { ProfessionalCard } from "@/components/professional-card";
import { ClinicMap } from "@/components/clinic-map";

export default function ClinicaPage({ params }: PageProps<"/clinicas/[slug]">) {
  return (
    <div>
      <Link href="/clinicas" className="text-sm text-teal-700">
        ← Todas las clínicas
      </Link>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando clínica…</p>}>
        <ClinicDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ClinicDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: clinic } = await supabase
    .from("clinics")
    .select("id, name, slug, address, commune, city, latitude, longitude, phone, description, active")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle<Clinic>();
  if (!clinic) notFound();

  const { data: pros } = await supabase
    .from("professionals")
    .select(PROFESSIONAL_SELECT)
    .eq("clinic_id", clinic.id)
    .eq("active", true)
    .order("full_name")
    .returns<Professional[]>();

  const bySpecialty = new Map<string, Professional[]>();
  for (const p of pros ?? []) {
    const key = p.specialty?.name ?? "Otras";
    bySpecialty.set(key, [...(bySpecialty.get(key) ?? []), p]);
  }
  const groups = [...bySpecialty.entries()].sort(([a], [b]) => a.localeCompare(b, "es"));

  return (
    <>
      <h1 className="page-title mt-3">{clinic.name}</h1>
      <p className="text-slate-600">
        {[clinic.address, clinic.commune].filter(Boolean).join(", ")}
        {clinic.phone && ` · ${clinic.phone}`}
      </p>
      {clinic.description && <p className="mt-2 max-w-2xl text-slate-600">{clinic.description}</p>}
      <ClinicMap
        name={clinic.name}
        address={clinic.address}
        commune={clinic.commune}
        city={clinic.city}
        latitude={clinic.latitude}
        longitude={clinic.longitude}
      />

      {groups.length === 0 ? (
        <p className="mt-8 text-slate-500">Esta clínica aún no publica especialistas.</p>
      ) : (
        groups.map(([name, list]) => (
          <section key={name} className="mt-8">
            <h2 className="text-lg font-semibold">{name}</h2>
            <ul className="stagger mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <ProfessionalCard key={p.id} p={p} showClinic={false} />
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}
