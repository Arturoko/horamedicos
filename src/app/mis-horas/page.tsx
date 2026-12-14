import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { appointmentEvent, googleCalendarUrl } from "@/lib/calendar";
import { siteUrl } from "@/lib/supabase/env";
import { splitAppointments, type AppointmentRow } from "@/lib/types";
import { Notice } from "@/components/ui";
import { cancelAppointment } from "./actions";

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
  const { reservada, clave } = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?next=/mis-horas");

  const { data } = await supabase
    .from("appointments")
    .select(
      "id, status, prevision, notes, slot:slots(id, professional_id, starts_at, ends_at, professional:professionals(full_name, specialty:specialties(name), clinic:clinics(name, slug, address, commune)))",
    )
    .order("created_at", { ascending: false })
    .returns<AppointmentRow[]>();

  const { upcoming, past } = splitAppointments(data ?? []);
  const site = siteUrl();

  return (
    <div className="mt-6 space-y-8">
      {reservada && <Notice tone="ok">Tu hora quedó reservada.</Notice>}
      {clave && <Notice tone="ok">Tu contraseña quedó cambiada.</Notice>}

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
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            {past.map((a) => (
              <li key={a.id}>
                {a.slot!.professional?.full_name} · <span className="capitalize">{formatDateTime(a.slot!.starts_at)}</span>
                {a.status === "cancelled" && " · cancelada"}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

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
