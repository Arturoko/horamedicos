import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDateTime, formatTime } from "@/lib/format";
import { groupByDay, isDayKey, todayKey, weekStart } from "@/lib/calendar";
import { PROFESSIONAL_SELECT, type Professional } from "@/lib/types";

type BoardSlot = { id: string; starts_at: string; ends_at: string; available: boolean };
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

  const { data } = await supabase.rpc("slot_board", { p_professional_id: id });
  const board = (data ?? []) as BoardSlot[];
  const slots = board.filter((s) => s.available);

  const today = todayKey();
  const first = slots[0] ? dayKey(slots[0].starts_at) : board[0] ? dayKey(board[0].starts_at) : today;
  const start = weekStart(isDayKey(sp.semana) ? sp.semana : first);
  const byDay = groupByDay(board);
  const cells = new Map<string, React.ReactNode[]>();
  for (const [day, list] of byDay) {
    cells.set(
      day,
      list.map((s) =>
        s.available ? (
          <Link
            key={s.id}
            href={`/reservar/${s.id}`}
            className="slot"
            title={`Reservar ${formatDateTime(s.starts_at)}`}
          >
            {formatTime(s.starts_at)}
          </Link>
        ) : (
          <span key={s.id} className="slot-taken" title="Hora ocupada" aria-label={`${formatTime(s.starts_at)}, ocupada`}>
            <span className="line-through">{formatTime(s.starts_at)}</span>
            <span className="block text-[10px] font-medium no-underline">Ocupado</span>
          </span>
        ),
      ),
    );
  }
  const inWeek = slots.some((s) => weekStart(dayKey(s.starts_at)) === start);
  const next = slots.find((s) => dayKey(s.starts_at) >= start);

  return (
    <>
      <h1 className="page-title mt-3">{pro.full_name}</h1>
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
      {board.length === 0 ? (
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
          <p className="text-xs text-slate-500">
            Horas en hora de Chile. Toca una hora libre para reservarla; las tachadas ya están ocupadas.
          </p>
        </div>
      )}
    </>
  );
}
