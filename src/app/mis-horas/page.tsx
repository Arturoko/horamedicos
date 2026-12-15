import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { appointmentEvent, googleCalendarUrl } from "@/lib/calendar";
import { siteUrl } from "@/lib/supabase/env";
import { splitAppointments, type AppointmentRow } from "@/lib/types";
import { Notice } from "@/components/ui";
import { cancelAppointment, submitReview } from "./actions";
import { StarInput, Stars } from "@/components/reviews";

export const metadata = { title: "Mis horas · HoraMédicos" };

export default function MisHorasPage({ searchParams }: PageProps<"/mis-horas">) {
  return (
    <div>
      <h1 className="page-title">Mis horas</h1>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando tus reservas…</p>}>
        <Appointments searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Appointments({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reservada, clave, opinion } = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?next=/mis-horas");

  const { data } = await supabase
    .from("appointments")
    .select(
      "id, status, prevision, notes, slot:slots(id, professional_id, starts_at, ends_at, professional:professionals(full_name, specialty:specialties(name), clinic:clinics(name, slug, address, commune)))",
    )
    // Solo las propias: el administrador, la clínica y el médico también pueden leer otras reservas.
    .eq("patient_id", auth.user.id)
    .order("created_at", { ascending: false })
    .returns<AppointmentRow[]>();

  const { upcoming, past } = splitAppointments(data ?? []);
  const { data: myReviews } = await supabase
    .from("reviews")
    .select("appointment_id, rating, comment, hidden")
    .eq("patient_id", auth.user.id)
    .returns<MyReview[]>();
  const reviewByAppt = new Map((myReviews ?? []).map((r) => [r.appointment_id, r]));
  const site = siteUrl();

  return (
    <div className="mt-6 space-y-8">
      {reservada && <Notice tone="ok">Tu hora quedó reservada.</Notice>}
      {clave && <Notice tone="ok">Tu contraseña quedó cambiada.</Notice>}
      {opinion === "ok" && <Notice tone="ok">Gracias, tu opinión quedó publicada en la página del médico.</Notice>}
      {opinion === "error" && (
        <Notice tone="error">No se pudo guardar tu opinión. Elige una nota de 1 a 5 e inténtalo de nuevo.</Notice>
      )}

      <section>
        <h2 className="text-lg font-semibold">Próximas</h2>
        {upcoming.length === 0 ? (
          <p className="mt-2 text-slate-500">
            No tienes horas reservadas.{" "}
            <Link href="/profesionales" className="font-medium text-teal-700">
              Reserva una
            </Link>
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {upcoming.map((a) => (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-4 p-4 transition hover:border-teal-200">
                <div>
                  <p className="font-semibold">{a.slot!.professional?.full_name}</p>
                  <p className="text-sm text-slate-600">
                    {a.slot!.professional?.specialty?.name}
                    {a.slot!.professional?.clinic && ` · ${a.slot!.professional.clinic.name}`} · <span className="capitalize">{formatDateTime(a.slot!.starts_at)}</span>
                  </p>
                  {a.prevision && <p className="text-xs text-slate-500">{a.prevision}</p>}
                  <p className="text-xs text-slate-500">Podrás calificar esta atención cuando haya pasado la hora.</p>
                  <AddToCalendar id={a.id} event={appointmentEvent(a, site)} />
                </div>
                <form action={cancelAppointment}>
                  <input type="hidden" name="appointment_id" value={a.id} />
                  <button type="submit" className="cursor-pointer rounded-lg px-2 py-1 text-sm font-medium text-red-700 transition-colors hover:bg-red-50">
                    Cancelar
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Anteriores y canceladas</h2>
          <p className="text-sm text-slate-500">Puedes calificar las atenciones a las que fuiste, con nota y comentario.</p>
          <ul className="mt-3 space-y-3">
            {past.map((a) => {
              const review = reviewByAppt.get(a.id);
              const canReview = a.status === "confirmed";
              return (
                <li key={a.id} className="card p-4">
                  <p className="text-sm text-slate-700">
                    <span className="font-semibold">{a.slot!.professional?.full_name}</span>
                    {a.slot!.professional?.specialty?.name && ` · ${a.slot!.professional.specialty.name}`} ·{" "}
                    <span className="capitalize">{formatDateTime(a.slot!.starts_at)}</span>
                    {a.status === "cancelled" && <span className="text-slate-500"> · cancelada</span>}
                  </p>
                  {canReview && review && (
                    <p className="mt-1 text-sm text-slate-600">
                      Tu opinión: <Stars value={review.rating} />
                      {review.hidden && <span className="ml-2 text-xs text-slate-500">(la clínica la ocultó)</span>}
                    </p>
                  )}
                  {canReview && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-medium text-teal-700">
                        {review ? "Editar mi opinión" : "Calificar atención"}
                      </summary>
                      <form action={submitReview} className="mt-3 space-y-3">
                        <input type="hidden" name="appointment_id" value={a.id} />
                        <input type="hidden" name="professional_id" value={a.slot!.professional_id} />
                        <StarInput defaultValue={review?.rating} />
                        <textarea
                          name="comment"
                          defaultValue={review?.comment ?? ""}
                          rows={3}
                          maxLength={1000}
                          className="input"
                          placeholder="¿Cómo fue tu atención? Tu comentario se publica con tu nombre y la inicial de tu apellido."
                        />
                        <button
                          type="submit"
                          className="cursor-pointer rounded-lg bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
                        >
                          {review ? "Guardar cambios" : "Publicar opinión"}
                        </button>
                      </form>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

type MyReview = { appointment_id: string; rating: number; comment: string | null; hidden: boolean };

function AddToCalendar({ id, event }: { id: string; event: ReturnType<typeof appointmentEvent> }) {
  if (!event) return null;
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className="font-medium text-teal-700 hover:underline">
        Agregar a Google Calendar
      </a>
      <a href={`/mis-horas/${id}/calendario`} className="font-medium text-teal-700 hover:underline">
        Descargar para otro calendario (.ics)
      </a>
    </p>
  );
}
