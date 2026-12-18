import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PROFESSIONAL_SELECT, type Clinic, type Professional } from "@/lib/types";
import { ProfessionalCard } from "@/components/professional-card";
import { ClinicMap } from "@/components/clinic-map";
import { clinicImageUrl } from "@/lib/photo";

export async function generateMetadata({ params }: PageProps<"/clinicas/[slug]">) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("clinics")
    .select("name, description, logo_path, cover_path")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle<Pick<Clinic, "name" | "description" | "logo_path" | "cover_path">>();
  if (!data) return { title: "Clínica · HoraMédicos" };
  const image = clinicImageUrl(data.cover_path) ?? clinicImageUrl(data.logo_path);
  return {
    title: `${data.name} · HoraMédicos`,
    description: data.description ?? `Reserva tu hora con los especialistas de ${data.name}.`,
    openGraph: image ? { images: [image] } : undefined,
  };
}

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
    .select("id, name, slug, address, commune, city, latitude, longitude, phone, description, active, logo_path, cover_path")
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
      <ClinicHero clinic={clinic} doctors={pros?.length ?? 0} />
      {clinic.description && <p className="mt-5 max-w-2xl text-slate-600">{clinic.description}</p>}
      <ClinicMap
        name={clinic.name}
        address={clinic.address}
        commune={clinic.commune}
        city={clinic.city}
        latitude={clinic.latitude}
        longitude={clinic.longitude}
      />

      <span id="especialistas" className="block scroll-mt-24" aria-hidden />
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

/** Portada de la clínica: con su foto y su logo si los subió, o con los colores de HoraMédicos si no. */
function ClinicHero({ clinic, doctors }: { clinic: Clinic; doctors: number }) {
  const cover = clinicImageUrl(clinic.cover_path);
  const logo = clinicImageUrl(clinic.logo_path);
  const place = [clinic.address, clinic.commune, clinic.city && clinic.city !== clinic.commune ? clinic.city : null]
    .filter(Boolean)
    .join(", ");
  const count = doctors === 1 ? "1 especialista" : `${doctors} especialistas`;

  return (
    <section
      className={`animate-fade-up relative mt-3 overflow-hidden rounded-3xl ${
        cover
          ? "flex min-h-60 flex-col justify-end bg-slate-900 sm:min-h-80"
          : "border border-teal-100 bg-gradient-to-br from-teal-50 via-white to-white"
      }`}
    >
      {cover && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span
            className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/35 to-slate-900/5"
            aria-hidden
          />
        </>
      )}
      <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:p-8">
        {logo && (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-slate-900/5 sm:h-24 sm:w-24">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt={`Logo de ${clinic.name}`} className="h-full w-full object-contain p-2" />
          </span>
        )}
        <div className="min-w-0">
          <p className={`eyebrow ${cover ? "text-teal-200" : ""}`}>Reserva tu hora en línea</p>
          <h1 className={`mt-1 text-3xl font-bold tracking-tight sm:text-4xl ${cover ? "text-white" : "text-slate-900"}`}>
            {clinic.name}
          </h1>
          <p className={`mt-1 text-sm sm:text-base ${cover ? "text-slate-200" : "text-slate-600"}`}>
            {place}
            {clinic.phone && (
              <>
                {place && " · "}
                <a href={`tel:${clinic.phone.replace(/[^+\d]/g, "")}`} className="underline-offset-2 hover:underline">
                  {clinic.phone}
                </a>
              </>
            )}
          </p>
          {doctors > 0 && (
            <a
              href="#especialistas"
              className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium backdrop-blur transition-colors ${
                cover
                  ? "bg-white/15 text-white ring-1 ring-white/30 hover:bg-white/25"
                  : "bg-teal-600 text-white hover:bg-teal-700"
              }`}
            >
              Ver {count} →
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
