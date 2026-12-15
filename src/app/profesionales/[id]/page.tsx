import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDate, formatDateTime, formatTime } from "@/lib/format";
import { groupByDay, isDayKey, todayKey, weekStart } from "@/lib/calendar";
import { PROFESSIONAL_SELECT, type Professional } from "@/lib/types";
import { WeekGrid, WeekNav } from "@/components/week-calendar";
import { Stars, ratingSummary, type PublicReview } from "@/components/reviews";
import { DoctorAvatar } from "@/components/avatar";

type BoardSlot = {
  id: string;
  starts_at: string;
  ends_at: string;
  available: boolean;
};

export default function ProfesionalPage({
  params,
  searchParams,
}: PageProps<"/profesionales/[id]">) {
  return (
    <div>
      <Link href="/profesionales" className="text-sm text-teal-700">
        ← Todos los profesionales
      </Link>
      <Suspense
        fallback={<p className="mt-6 text-slate-500">Cargando horas…</p>}
      >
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
    .select(`${PROFESSIONAL_SELECT}, education, experience`)
    .eq("id", id)
    .maybeSingle<Professional>();
  if (!pro) notFound();

  const [{ data }, { data: reviewData }] = await Promise.all([
    supabase.rpc("slot_board", { p_professional_id: id }),
    supabase.rpc("professional_reviews", { p_professional_id: id }),
  ]);
  const reviews = (reviewData ?? []) as PublicReview[];
  const summary = ratingSummary(reviews);
  const board = (data ?? []) as BoardSlot[];
  const slots = board.filter((s) => s.available);

  const today = todayKey();
  const first = slots[0]
    ? dayKey(slots[0].starts_at)
    : board[0]
      ? dayKey(board[0].starts_at)
      : today;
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
          <span
            key={s.id}
            className="slot-taken"
            title="Hora ocupada"
            aria-label={`${formatTime(s.starts_at)}, ocupada`}
          >
            <span className="line-through">{formatTime(s.starts_at)}</span>
            <span className="block text-[10px] font-medium no-underline">
              Ocupado
            </span>
          </span>
        ),
      ),
    );
  }
  const inWeek = slots.some((s) => weekStart(dayKey(s.starts_at)) === start);
  const next = slots.find((s) => dayKey(s.starts_at) >= start);

  return (
    <>
      <section className="card mt-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <DoctorAvatar
              name={pro.full_name}
              photoPath={pro.photo_path}
              size={96}
              className="rounded-3xl"
            />
            <div>
              <h1 className="page-title">{pro.full_name}</h1>
              <p className="mt-1 text-teal-700">
                {pro.specialty?.name}
                {pro.clinic && (
                  <>
                    {" · "}
                    <Link
                      href={`/clinicas/${pro.clinic.slug}`}
                      className="hover:underline"
                    >
                      {pro.clinic.name}
                    </Link>
                  </>
                )}
              </p>
            </div>
          </div>
          {summary ? (
            <a
              href="#opiniones"
              className="rounded-xl bg-amber-50 px-3 py-2 text-right transition-colors hover:bg-amber-100"
            >
              <span className="flex items-center gap-2">
                <span className="text-xl font-bold text-slate-900 tabular-nums">
                  {summary.avg.toFixed(1)}
                </span>
                <Stars value={summary.avg} />
              </span>
              <span className="block text-xs text-slate-600">
                {summary.count} {summary.count === 1 ? "opinión" : "opiniones"}
              </span>
            </a>
          ) : (
            <span className="text-sm text-slate-500">Aún sin opiniones</span>
          )}
        </div>
        {pro.bio && (
          <p className="mt-4 max-w-3xl whitespace-pre-line text-slate-700">
            {pro.bio}
          </p>
        )}
        <dl className="mt-5 grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div>
            <dt className="eyebrow">Especialidad</dt>
            <dd className="mt-1.5 text-sm text-slate-700">
              {pro.specialty?.name ?? "Sin especificar"}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Formación</dt>
            <dd className="mt-1.5 text-sm whitespace-pre-line text-slate-700">
              {pro.education || (
                <span className="text-slate-400">
                  El médico aún no la agrega.
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Experiencia</dt>
            <dd className="mt-1.5 text-sm whitespace-pre-line text-slate-700">
              {pro.experience || (
                <span className="text-slate-400">
                  El médico aún no la agrega.
                </span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <h2 className="mt-8 text-lg font-semibold">Horas disponibles</h2>
      {board.length === 0 ? (
        <p className="mt-2 text-slate-500">No quedan horas libres por ahora.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <WeekNav
            start={start}
            basePath={`/profesionales/${id}`}
            today={today}
            min={weekStart(today)}
          />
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
            Horas en hora de Chile. Toca una hora libre para reservarla; las
            tachadas ya están ocupadas.
          </p>
        </div>
      )}

      <section id="opiniones" className="mt-10 scroll-mt-24">
        <h2 className="text-lg font-semibold">Opiniones de pacientes</h2>
        <p className="text-sm text-slate-500">
          Solo opinan pacientes que tuvieron hora con este médico. Si te
          atendiste, califica tu atención en{" "}
          <Link
            href="/mis-horas"
            className="font-medium text-teal-700 hover:underline"
          >
            Mis horas
          </Link>
          .
        </p>
        {reviews.length === 0 ? (
          <p className="mt-3 text-slate-500">Todavía no hay opiniones.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {reviews.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex items-center justify-between gap-2">
                  <Stars value={r.rating} />
                  <span className="text-xs text-slate-500">
                    {formatDate(r.created_at)}
                  </span>
                </div>
                {r.comment && (
                  <p className="mt-2 text-sm whitespace-pre-line text-slate-700">
                    {r.comment}
                  </p>
                )}
                <p className="mt-2 text-xs font-medium text-slate-500">
                  {r.author}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
