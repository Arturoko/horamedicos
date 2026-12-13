import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDay, formatTime } from "@/lib/format";
import { addDays, feedLinks, googleCalendarUrl, groupByDay, isDayKey, todayKey, weekStart } from "@/lib/calendar";
import { WeekGrid, WeekNav } from "@/components/week-calendar";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { Flash, NoAccess, SectionTitle, dangerLink, smallButton } from "@/components/panel";
import { siteUrl } from "@/lib/supabase/env";
import { createSlots, deleteFreeSlotsDay, deleteSlot, resetCalendarLink, staffCancel, updateMyBio } from "../../actions";

export const metadata = { title: "Agenda · Panel · Hora Médico" };

const WEEKDAYS = [
  [1, "Lun"],
  [2, "Mar"],
  [3, "Mié"],
  [4, "Jue"],
  [5, "Vie"],
  [6, "Sáb"],
  [7, "Dom"],
] as const;

export default function AgendaPage({ params, searchParams }: PageProps<"/panel/agenda/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/panel" className="text-sm text-teal-700">
        ← Panel
      </Link>
      <Suspense fallback={<p className="text-slate-500">Cargando…</p>}>
        <Flash searchParams={searchParams} />
        <Agenda params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type SlotRow = {
  id: string;
  starts_at: string;
  ends_at: string;
  appointments: {
    id: string;
    status: "confirmed" | "cancelled";
    prevision: string | null;
    notes: string | null;
    patient: { full_name: string | null; phone: string | null; rut: string | null } | null;
  }[];
};

function chileToday(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return dayKey(d.toISOString());
}

async function Agenda({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const roles = await getRoles({ claim: true });
  if (!roles) redirect(`/ingresar?next=/panel/agenda/${id}`);

  const supabase = await createClient();
  const { data: pro } = await supabase
    .from("professionals")
    .select("id, full_name, bio, clinic_id, specialty:specialties(name), clinic:clinics(name, address, commune)")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      full_name: string;
      bio: string | null;
      clinic_id: string;
      specialty: { name: string } | null;
      clinic: { name: string; address: string | null; commune: string | null } | null;
    }>();
  if (!pro) {
    if (!roles.platform_admin && !roles.clinics.length && roles.professional?.id !== id) return <NoAccess />;
    notFound();
  }
  const isSelf = roles.professional?.id === id;
  const canManage = isSelf || roles.platform_admin || roles.clinics.some((c) => c.id === pro.clinic_id);
  if (!canManage) return <NoAccess />;

  const today = todayKey();
  const start = weekStart(isDayKey(sp.semana) ? sp.semana : today);
  // Margen de un día a cada lado por la zona horaria; luego se filtra por día de Chile.
  const from = `${addDays(start, -1)}T00:00:00Z`;
  const until = `${addDays(start, 8)}T00:00:00Z`;
  const { data: rawSlots } = await supabase
    .from("slots")
    .select(
      "id, starts_at, ends_at, appointments(id, status, prevision, notes, patient:profiles(full_name, phone, rut))",
    )
    .eq("professional_id", id)
    .gte("starts_at", from)
    .lt("starts_at", until)
    .order("starts_at")
    .returns<SlotRow[]>();

  const { data: token } = await supabase.rpc("calendar_token", { p_professional_id: id });
  const feed = typeof token === "string" ? feedLinks(siteUrl(), token) : null;

  const slots = (rawSlots ?? []).filter((s) => weekStart(dayKey(s.starts_at)) === start);
  const days = groupByDay(slots);
  const confirmed = (s: SlotRow) => s.appointments.find((a) => a.status === "confirmed");
  const booked = slots.filter(confirmed).length;
  const now = new Date().toISOString();
  const where = pro.clinic ? [pro.clinic.name, pro.clinic.address, pro.clinic.commune].filter(Boolean).join(", ") : undefined;

  const cells = new Map<string, React.ReactNode[]>();
  for (const [day, list] of days) {
    cells.set(
      day,
      list.map((s) => {
        const appt = confirmed(s);
        const past = s.starts_at < now;
        return (
          <a
            key={s.id}
            href={`#hora-${s.id}`}
            title={appt ? appt.patient?.full_name ?? "Reservada" : "Libre"}
            className={`rounded-lg px-1.5 py-1 text-xs leading-tight transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
              appt
                ? "bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-sm shadow-teal-700/20"
                : "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            } ${past ? "opacity-50" : ""}`}
          >
            <span className="font-semibold tabular-nums">{formatTime(s.starts_at)}</span>
            <span className="block truncate">{appt ? appt.patient?.full_name ?? "Reservada" : "Libre"}</span>
          </a>
        );
      }),
    );
  }

  return (
    <>
      <div>
        <h1 className="page-title">{isSelf ? "Mi agenda" : `Agenda de ${pro.full_name}`}</h1>
        <p className="text-sm text-slate-500">
          {pro.full_name} · {pro.specialty?.name} · {pro.clinic?.name}
        </p>
      </div>

      <Card>
        <SectionTitle>Calendario</SectionTitle>
        <div className="mt-3 space-y-3">
          <WeekNav start={start} basePath={`/panel/agenda/${id}`} today={today} />
          <WeekGrid start={start} today={today} cells={cells} />
          <p className="text-sm text-slate-500">
            {slots.length} horas esta semana, {booked} reservadas.{" "}
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-3 rounded bg-gradient-to-br from-teal-500 to-teal-700" /> reservada
            </span>{" "}
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-3 rounded border border-emerald-300 bg-emerald-50" /> libre
            </span>
          </p>
        </div>
        {!days.size && (
          <p className="mt-3 text-sm text-slate-500">No hay horas publicadas esta semana. Créalas abajo.</p>
        )}
        <div className="mt-6 space-y-5">
          {[...days.entries()].map(([day, list]) => {
            const free = list.filter((s) => !confirmed(s)).length;
            return (
              <div key={day}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-1">
                  <h3 className="font-semibold capitalize">{formatDay(list[0].starts_at)}</h3>
                  {free > 0 && (
                    <form action={deleteFreeSlotsDay}>
                      <input type="hidden" name="professional_id" value={id} />
                      <input type="hidden" name="day" value={day} />
                      <button className={dangerLink}>Borrar las {free} horas libres del día</button>
                    </form>
                  )}
                </div>
                <ul className="mt-2 space-y-1.5">
                  {list.map((s) => {
                    const appt = confirmed(s);
                    return (
                      <li
                        key={s.id}
                        id={`hora-${s.id}`}
                        className="flex scroll-mt-20 flex-wrap items-center justify-between gap-2 text-sm target:rounded target:bg-amber-50"
                      >
                        <span>
                          <span className="font-medium tabular-nums">{formatTime(s.starts_at)}</span>{" "}
                          {appt ? (
                            <span className="text-slate-800">
                              · Reservada: {appt.patient?.full_name ?? "Paciente"}
                              {appt.patient?.phone && ` · ${appt.patient.phone}`}
                              {appt.prevision && ` · ${appt.prevision}`}
                              {appt.notes && <span className="block pl-12 text-slate-500">“{appt.notes}”</span>}
                              <a
                                href={googleCalendarUrl({
                                  uid: `cita-${appt.id}`,
                                  title: `Paciente: ${appt.patient?.full_name ?? "reserva"}`,
                                  start: s.starts_at,
                                  end: s.ends_at,
                                  location: where,
                                  details: `Reserva en Hora Médico${appt.prevision ? ` · ${appt.prevision}` : ""}`,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block pl-12 text-teal-700 hover:underline"
                              >
                                Agregar a Google Calendar
                              </a>
                            </span>
                          ) : (
                            <span className="text-emerald-700">· Libre</span>
                          )}
                        </span>
                        {appt ? (
                          <form action={staffCancel}>
                            <input type="hidden" name="professional_id" value={id} />
                            <input type="hidden" name="appointment_id" value={appt.id} />
                            <button className={dangerLink}>Cancelar reserva</button>
                          </form>
                        ) : (
                          <form action={deleteSlot}>
                            <input type="hidden" name="professional_id" value={id} />
                            <input type="hidden" name="slot_id" value={s.id} />
                            <button className="cursor-pointer rounded-lg px-2 py-1 text-sm text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700">Borrar</button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </Card>

      {feed && (
        <Card>
          <SectionTitle>{isSelf ? "Tu agenda" : "Agenda"} en Google Calendar</SectionTitle>
          <p className="mt-1 text-sm text-slate-600">
            Agrega este enlace una vez y las reservas aparecerán solas en el calendario. Google lo actualiza cada
            algunas horas; los cambios urgentes revísalos aquí.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <a
              href={feed.google}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              Agregar a Google Calendar
            </a>
            <a href={feed.webcal} className={smallButton}>
              Apple o Outlook
            </a>
          </div>
          <div className="mt-4">
            <Field label="O copia el enlace (en Google Calendar: Otros calendarios › Desde URL)">
              <input readOnly value={feed.https} className={`${inputClass} font-mono text-xs`} />
            </Field>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            El enlace muestra el nombre y la previsión de tus pacientes: no lo compartas. Si se filtró, cámbialo.
          </p>
          <form action={resetCalendarLink} className="mt-2">
            <input type="hidden" name="professional_id" value={id} />
            <button className={dangerLink}>Cambiar enlace</button>
          </form>
        </Card>
      )}

      <Card>
        <SectionTitle>Publicar horas</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Crea varias horas de una vez. Las que ya existen no se duplican. Máximo 120 días.
        </p>
        <form action={createSlots} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="professional_id" value={id} />
          <Field label="Desde">
            <input type="date" name="from" required defaultValue={chileToday(1)} className={inputClass} />
          </Field>
          <Field label="Hasta">
            <input type="date" name="to" required defaultValue={chileToday(14)} className={inputClass} />
          </Field>
          <div className="sm:col-span-2">
            <p className="mb-1 text-sm font-medium text-slate-700">Días</p>
            <div className="flex flex-wrap gap-3">
              {WEEKDAYS.map(([n, label]) => (
                <label key={n} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" name="weekdays" value={n} defaultChecked={n <= 5} /> {label}
                </label>
              ))}
            </div>
          </div>
          <Field label="Hora de inicio">
            <input type="time" name="start" required defaultValue="09:00" className={inputClass} />
          </Field>
          <Field label="Hora de término">
            <input type="time" name="end" required defaultValue="13:00" className={inputClass} />
          </Field>
          <Field label="Duración de cada hora">
            <select name="minutes" defaultValue="30" className={inputClass}>
              {[15, 20, 30, 40, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} minutos
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <Button type="submit">Publicar horas</Button>
          </div>
        </form>
      </Card>

      <Card>
        <SectionTitle>Presentación</SectionTitle>
        <form action={updateMyBio} className="mt-3 space-y-3">
          <input type="hidden" name="professional_id" value={id} />
          <textarea
            name="bio"
            defaultValue={pro.bio ?? ""}
            rows={3}
            className={inputClass}
            placeholder="Cuéntale a tus pacientes sobre tu experiencia."
          />
          <button className={smallButton}>Guardar presentación</button>
        </form>
      </Card>
    </>
  );
}
