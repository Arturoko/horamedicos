import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { PROFESSIONAL_SELECT, type Professional } from "@/lib/types";
import { ProfessionalCard } from "@/components/professional-card";
import { inputClass } from "@/components/ui";
import { loadClinicPoints, sameCity } from "@/lib/clinic-search";
import { clinicCity } from "@/lib/geo";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const metadata = { title: "Profesionales · HoraMédicos" };

export default function ProfesionalesPage({ searchParams }: PageProps<"/profesionales">) {
  return (
    <div>
      <p className="eyebrow">Encuentra a tu especialista</p>
      <h1 className="page-title mt-1">Profesionales</h1>
      <p className="mt-1 text-slate-600">Elige con quién quieres atenderte.</p>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando profesionales…</p>}>
        <ProfessionalList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProfessionalList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const especialidad = typeof sp.especialidad === "string" ? sp.especialidad : "";
  const clinica = typeof sp.clinica === "string" ? sp.clinica : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const ciudad = typeof sp.ciudad === "string" ? sp.ciudad.trim() : "";

  const supabase = await createClient();
  const [{ data: specialties }, { data: clinics }, { cities }] = await Promise.all([
    supabase.from("specialties").select("id, name").order("name"),
    supabase.from("clinics").select("id, name, slug").eq("active", true).order("name"),
    loadClinicPoints(),
  ]);

  let query = supabase
    .from("professionals")
    .select(`${PROFESSIONAL_SELECT.replace("clinic:clinics(name, slug)", "clinic:clinics(name, slug, commune, city)")}`)
    .eq("active", true)
    .order("full_name");
  if (especialidad) query = query.eq("specialty_id", especialidad);
  const clinicId = clinics?.find((c) => c.slug === clinica)?.id;
  if (clinicId) query = query.eq("clinic_id", clinicId);
  const { data: all, error } = await query.returns<
    (Professional & { clinic: (Professional["clinic"] & { city?: string | null }) | null })[]
  >();
  const words = norm(q).split(/\s+/).filter(Boolean);
  const data = (all ?? []).filter((p) => {
    if (ciudad && !(p.clinic && sameCity(clinicCity(p.clinic), ciudad))) return false;
    if (!words.length) return true;
    const text = norm(`${p.full_name} ${p.specialty?.name ?? ""}`);
    return words.every((w) => text.includes(w));
  });

  if (error) {
    return <p className="mt-6 text-red-700">No pudimos cargar los profesionales. Intenta más tarde.</p>;
  }

  return (
    <>
      <form className="card mt-6 flex flex-wrap items-end gap-3 p-4">
        <label className="flex flex-col text-sm font-medium text-slate-700">
          Buscar
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Nombre o especialidad"
            className={`${inputClass} w-64`}
          />
        </label>
        <label className="flex flex-col text-sm font-medium text-slate-700">
          Especialidad
          <select name="especialidad" defaultValue={especialidad} className={`${inputClass} w-56`}>
            <option value="">Todas</option>
            {specialties?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm font-medium text-slate-700">
          Clínica
          <select name="clinica" defaultValue={clinica} className={`${inputClass} w-56`}>
            <option value="">Todas</option>
            {clinics?.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm font-medium text-slate-700">
          Ciudad
          <select name="ciudad" defaultValue={ciudad} className={`${inputClass} w-48`}>
            <option value="">Todas</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-secondary">
          Buscar
        </button>
      </form>

      {!data.length ? (
        <p className="mt-6 text-slate-500">No hay profesionales con esos filtros.</p>
      ) : (
        <ul className="stagger mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => (
            <ProfessionalCard key={p.id} p={p} />
          ))}
        </ul>
      )}
    </>
  );
}
