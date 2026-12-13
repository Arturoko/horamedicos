import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDateTime, formatTime } from "@/lib/format";
import { groupByDay, isDayKey, todayKey, weekStart } from "@/lib/calendar";
import { PROFESSIONAL_SELECT, type Professional, type Slot } from "@/lib/types";
import { WeekGrid, WeekNav } from "@/components/week-calendar";

export default function ProfesionalPage({ params, searchParams }: PageProps<"/profesionales/[id]">) {
  return (
    <div>
      <Link href="/profesionales" className="text-sm text-teal-700">
        ← Todos los profesionales
      </Link>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando horas…</p>}>
        <ProfessionalSlots params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProfessionalSlots({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const supabase = await createClient();

  const { data: pro } = await supabase
    .from("professionals")
    .select(PROFESSIONAL_SELECT)
    .eq("id", id)
    .maybeSingle<Professional>();
  if (!pro) notFound();

  const { data } = await supabase.rpc("available_slots", { p_professional_id: id });
  const slots = (data ?? []) as Slot[];

  const today = todayKey();
  const first = slots[0] ? dayKey(slots[0].starts_at) : today;
  const start = weekStart(isDayKey(sp.semana) ? sp.semana : first);
  const byDay = groupByDay(slots);
  const cells = new Map<string, React.ReactNode[]>();
  for (const [day, list] of byDay) {
    cells.set(
      day,
      list.map((s) => (
        <Link
          key={s.id}
          href={`/reservar/${s.id}`}
          className="rounded-md border border-teal-600 px-1 py-1 text-center text-sm font-medium tabular-nums text-teal-700 hover:bg-teal-600 hover:text-white"
          title={`Reservar ${formatDateTime(s.starts_at)}`}
        >
          {formatTime(s.starts_at)}
        </Link>
      )),
    );
  }
  const inWeek = [...byDay.keys()].some((d) => weekStart(d) === start);
  const next = slots.find((s) => dayKey(s.starts_at) >= start);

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
      {slots.length === 0 ? (
        <p className="mt-2 text-slate-500">No quedan horas libres por ahora.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <WeekNav start={start} basePath={`/profesionales/${id}`} today={today} min={weekStart(today)} />
          <WeekGrid start={start} today={today} cells={cells} />
          {!inWeek && (
            <p className="text-sm text-slate-600">
              {next ? (
                <>
                  No hay horas libres esta semana. La próxima es el{" "}
                  <Link
                    href={`/profesionales/${id}?semana=${dayKey(next.starts_at)}`}
                    className="font-medium capitalize text-teal-700"
                    scroll={false}
                  >
                    {formatDateTime(next.starts_at)}
                  </Link>
                  .
                </>
              ) : (
                "No hay horas libres desde esta semana en adelante."
              )}
            </p>
          )}
          <p className="text-xs text-slate-500">Horas en hora de Chile. Toca una para reservarla.</p>
        </div>
      )}
    </>
  );
}
