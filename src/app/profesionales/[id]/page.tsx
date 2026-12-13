import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDay, formatTime } from "@/lib/format";
import { PROFESSIONAL_SELECT, type Professional, type Slot } from "@/lib/types";

export default function ProfesionalPage({ params }: PageProps<"/profesionales/[id]">) {
  return (
    <div>
      <Link href="/profesionales" className="text-sm text-teal-700">
        ← Todos los profesionales
      </Link>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando horas…</p>}>
        <ProfessionalSlots params={params} />
      </Suspense>
    </div>
  );
}

async function ProfessionalSlots({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: pro } = await supabase
    .from("professionals")
    .select(PROFESSIONAL_SELECT)
    .eq("id", id)
    .maybeSingle<Professional>();
  if (!pro) notFound();

  const { data } = await supabase.rpc("available_slots", { p_professional_id: id });
  const slots = (data ?? []) as Slot[];

  const byDay = new Map<string, Slot[]>();
  for (const s of slots) {
    const key = dayKey(s.starts_at);
    byDay.set(key, [...(byDay.get(key) ?? []), s]);
  }

  return (
    <>
      <h1 className="mt-3 text-2xl font-bold">{pro.full_name}</h1>
      <p className="text-teal-700">
        {pro.specialty?.name}
        {pro.clinic && (
          <>
            {" · "}
            <Link href={`/clinicas/${pro.clinic.slug}`} className="hover:underline">
              {pro.clinic.name}
            </Link>
          </>
        )}
      </p>
      {pro.bio && <p className="mt-2 max-w-2xl text-slate-600">{pro.bio}</p>}

      <h2 className="mt-8 text-lg font-semibold">Horas disponibles</h2>
      {byDay.size === 0 ? (
        <p className="mt-2 text-slate-500">No quedan horas libres por ahora.</p>
      ) : (
        <div className="mt-4 space-y-5">
          {[...byDay.values()].map((day) => (
            <div key={day[0].id}>
              <p className="font-medium capitalize">{formatDay(day[0].starts_at)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {day.map((s) => (
                  <Link
                    key={s.id}
                    href={`/reservar/${s.id}`}
                    className="rounded-md border border-teal-600 px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-600 hover:text-white"
                  >
                    {formatTime(s.starts_at)}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
