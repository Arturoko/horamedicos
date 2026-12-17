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
import {
  createSlots,
  deleteFreeSlotsDay,
  deleteSlot,
  resetCalendarLink,
  setRangeBlocked,
  setSlotBlocked,
  staffBook,
  staffCancel,
  resendConfirmation,
  updateMyProfile,
} from "../../actions";
import { PREVISIONES } from "@/lib/prevision";
import { PhotoUploader } from "@/components/photo-uploader";
import { photoUrl } from "@/lib/photo";
import { removeProfessionalPhoto, uploadProfessionalPhoto } from "../../photo-actions";

export const metadata = { title: "Agenda · Panel · HoraMédicos" };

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

type Appt = {
  id: string;
  status: "confirmed" | "cancelled";
  prevision: string | null;
  notes: string | null;
  manual_name: string | null;
  manual_phone: string | null;
  manual_rut: string | null;
  patient: { full_name: string | null; phone: string | null; rut: string | null } | null;
};

type SlotRow = {
  id: string;
  starts_at: string;
  ends_at: string;
  blocked: boolean;
  block_reason: string | null;
  appointments: Appt[];
};

function patientOf(a: Appt) {
  return {
    name: a.patient?.full_name ?? a.manual_name ?? "Paciente",
    phone: a.patient?.phone ?? a.manual_phone,
    rut: a.patient?.rut ?? a.manual_rut,
    manual: !a.patient && Boolean(a.manual_name),
  };
}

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
    .select("id, full_name, bio, education, experience, photo_path, clinic_id, specialty:specialties(name), clinic:clinics(name, address, commune)")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      full_name: string;
      bio: string | null;
      education: string | null;
      experience: string | null;
      photo_path: string | null;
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
      "id, starts_at, ends_at, blocked, appointments(id, status, prevision, notes, manual_name, manual_phone, manual_rut, patient:profiles(full_name, phone, rut))",
    )
    .eq("professional_id", id)
    .gte("starts_at", from)
    .lt("starts_at", until)
    .order("starts_at")
    .returns<Omit<SlotRow, "block_reason">[]>();
  // El motivo de un bloqueo no es público: lo entrega una función solo a quien gestiona al médico.
  const { data: reasons } = await supabase
    .rpc("slot_block_reasons", { p_professional_id: id, p_from: from, p_until: until });
  const reasonRows = (reasons ?? []) as { id: string; block_reason: string | null }[];
  const reasonById = new Map(reasonRows.map((r) => [r.id, r.block_reason]));
  const slotsWithReasons: SlotRow[] = (rawSlots ?? []).map((s) => ({
    ...s,
    block_reason: reasonById.get(s.id) ?? null,
  }));

  const { data: token } = await supabase.rpc("calendar_token", { p_professional_id: id });
  const feed = typeof token === "string" ? feedLinks(siteUrl(), token) : null;

  const slots = slotsWithReasons.filter((s) => weekStart(dayKey(s.starts_at)) === start);
  const days = groupByDay(slots);
  const confirmed = (s: SlotRow) => s.appointments.find((a) => a.status === "confirmed");
  const booked = slots.filter(confirmed).length;
  const blockedCount = slots.filter((s) => s.blocked && !confirmed(s)).length;
  const now = new Date().toISOString();
  const where = pro.clinic ? [pro.clinic.name, pro.clinic.address, pro.clinic.commune].filter(Boolean).join(", ") : undefined;

  const base = `/panel/agenda/${id}`;
  const selSlot = typeof sp.hora === "string" ? slots.find((s) => s.id === sp.hora) : undefined;
  const selDay = selSlot ? dayKey(selSlot.starts_at) : isDayKey(sp.dia) && days.has(sp.dia) ? sp.dia : undefined;
  const slotHref = (s: SlotRow) => `${base}?semana=${start}&dia=${dayKey(s.starts_at)}&hora=${s.id}#detalle`;
  const dayHref = (day: string) => `${base}?semana=${start}&dia=${day}#detalle`;

  const cells = new Map<string, React.ReactNode[]>();
  for (const [day, list] of days) {
    cells.set(
      day,
      list.map((s) => {
        const appt = confirmed(s);
        const past = s.starts_at < now;
        const label = appt ? patientOf(appt).name : s.blocked ? "Bloqueada" : "Libre";
        return (
          <a
            key={s.id}
            href={slotHref(s)}
            title={appt ? label : s.blocked ? `Bloqueada${s.block_reason ? `: ${s.block_reason}` : ""}` : "Libre: toca para agendar o bloquear"}
            className={`rounded-lg px-1.5 py-1 text-xs leading-tight transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
              appt
                ? "bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-sm shadow-teal-700/20"
                : s.blocked
                  ? "border border-slate-300 bg-slate-100 text-slate-500"
                  : "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            } ${past ? "opacity-50" : ""} ${s.id === selSlot?.id ? "ring-2 ring-amber-400 ring-offset-1" : ""}`}
          >
            <span className={`font-semibold tabular-nums ${s.blocked && !appt ? "line-through" : ""}`}>
              {formatTime(s.starts_at)}
            </span>
            <span className="block truncate">{label}</span>
          </a>
        );
      }),
    );
  }

  const dayList = selDay ? (days.get(selDay) ?? []) : [];
  const dayFree = dayList.filter((s) => !confirmed(s)).length;
  const dayOpen = dayList.filter((s) => !confirmed(s) && !s.blocked && s.starts_at > now).length;
  const dayHidden = (
    <>
      <input type="hidden" name="professional_id" value={id} />
      <input type="hidden" name="semana" value={start} />
      <input type="hidden" name="dia" value={selDay ?? ""} />
    </>
  );

  function slotDetail(s: SlotRow) {
    const appt = confirmed(s);
    const past = s.starts_at < now;
    const who = appt ? patientOf(appt) : null;
    const keep = (
      <>
        {dayHidden}
        <input type="hidden" name="slot_id" value={s.id} />
        <input type="hidden" name="hora" value={s.id} />
      </>
    );
    const del = (
      <form action={deleteSlot}>
        {dayHidden}
        <input type="hidden" name="slot_id" value={s.id} />
        <button className="cursor-pointer rounded-lg px-2 py-1 text-sm text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700">
          Borrar hora
        </button>
      </form>
    );
    return (
      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>
            <span className={`text-lg font-semibold tabular-nums ${s.blocked && !appt ? "text-slate-400 line-through" : ""}`}>
              {formatTime(s.starts_at)}
            </span>{" "}
            {appt ? (
              <span className="font-medium text-teal-700">Reservada</span>
            ) : s.blocked ? (
              <span className="text-slate-500">Bloqueada{s.block_reason ? `: ${s.block_reason}` : ""}</span>
            ) : (
              <span className="text-emerald-700">Libre</span>
            )}
            {past && <span className="text-slate-400"> · ya pasó</span>}
          </p>
          <span className="flex flex-wrap items-center gap-1">
            {appt ? (
              <>
                {!past && who && !who.manual && (
                  <form action={resendConfirmation}>
                    {keep}
                    <input type="hidden" name="appointment_id" value={appt.id} />
                    <button className={smallButton}>Reenviar confirmación</button>
                  </form>
                )}
                <form action={staffCancel}>
                  {keep}
                  <input type="hidden" name="appointment_id" value={appt.id} />
                  <button className={dangerLink}>Cancelar reserva</button>
                </form>
              </>
            ) : (
              <>
                {s.blocked && !past && (
                  <form action={setSlotBlocked}>
                    {keep}
                    <input type="hidden" name="blocked" value="false" />
                    <button className={smallButton}>Desbloquear</button>
                  </form>
                )}
                {del}
              </>
            )}
          </span>
        </div>

        {appt && who && (
          <div className="mt-2 space-y-0.5 text-slate-700">
            <p className="font-medium text-slate-900">
              {who.name}
              {who.manual && <span className="font-normal text-slate-500"> (agendado por la consulta)</span>}
            </p>
            {who.rut && <p>RUT {who.rut}</p>}
            {who.phone && <p>{who.phone}</p>}
            {appt.prevision && <p>{appt.prevision}</p>}
            {appt.notes && <p className="text-slate-500">“{appt.notes}”</p>}
            <a
              href={googleCalendarUrl({
                uid: `cita-${appt.id}`,
                title: `Paciente: ${who.name}`,
                start: s.starts_at,
                end: s.ends_at,
                location: where,
                details: `Reserva en HoraMédicos${appt.prevision ? ` · ${appt.prevision}` : ""}`,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block pt-1 text-teal-700 hover:underline"
            >
              Agregar a Google Calendar
            </a>
          </div>
        )}

        {!appt && !s.blocked && !past && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <form action={staffBook} className="space-y-2 rounded-lg border border-slate-200 p-3">
              {keep}
              <p className="font-medium text-teal-700">Agendar paciente</p>
              <input name="name" required placeholder="Nombre del paciente" className="input" />
              <input
                name="rut"
                placeholder="RUT (opcional) ej: 12345678-5"
                pattern="[0-9]{7,8}-[0-9kK]"
                title="Sin puntos, con guion y dígito verificador"
                className="input"
              />
              <input name="phone" type="tel" placeholder="Teléfono (opcional)" className="input" />
              <select name="prevision" defaultValue="" className="input">
                <option value="">Previsión (opcional)</option>
                {PREVISIONES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <input name="notes" placeholder="Nota (opcional)" className="input" />
              <Button type="submit">Agendar a esta hora</Button>
            </form>
            <form action={setSlotBlocked} className="space-y-2 rounded-lg border border-slate-200 p-3">
              {keep}
              <input type="hidden" name="blocked" value="true" />
              <p className="font-medium text-slate-700">Bloquear hora</p>
              <input name="reason" placeholder="Motivo (opcional, solo tú lo ves)" className="input" />
              <Button type="submit">Bloquear</Button>
            </form>
          </div>
        )}
      </div>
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
          <WeekNav start={start} basePath={base} today={today} />
          <WeekGrid start={start} today={today} cells={cells} dayHref={dayHref} selectedDay={selDay} />
          <p className="text-sm text-slate-500">
            {slots.length} horas esta semana, {booked} reservadas
            {blockedCount > 0 && `, ${blockedCount} bloqueadas`}.{" "}
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-3 rounded bg-gradient-to-br from-teal-500 to-teal-700" /> reservada
            </span>{" "}
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-3 rounded border border-emerald-300 bg-emerald-50" /> libre
            </span>{" "}
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-3 rounded border border-slate-300 bg-slate-100" /> bloqueada
            </span>
          </p>
        </div>
        {!days.size && (
          <p className="mt-3 text-sm text-slate-500">No hay horas publicadas esta semana. Créalas abajo.</p>
        )}

        <div id="detalle" className="mt-5 scroll-mt-20 rounded-xl bg-slate-50 p-4">
          {!selDay ? (
            days.size > 0 && (
              <p className="text-sm text-slate-600">
                Toca una hora del calendario para agendar a un paciente, bloquearla o ver la reserva. Toca el nombre
                de un día para bloquearlo completo.
              </p>
            )
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold capitalize">{formatDay(dayList[0].starts_at)}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {dayOpen > 0 && (
                    <form action={setRangeBlocked}>
                      {dayHidden}
                      <input type="hidden" name="from" value={selDay} />
                      <input type="hidden" name="to" value={selDay} />
                      <button className={smallButton}>Bloquear el día</button>
                    </form>
                  )}
                  {dayFree > 0 && (
                    <form action={deleteFreeSlotsDay}>
                      {dayHidden}
                      <input type="hidden" name="day" value={selDay} />
                      <button className={dangerLink}>Borrar las {dayFree} horas libres del día</button>
                    </form>
                  )}
                  <a href={`${base}?semana=${start}`} className="text-sm text-slate-500 hover:text-slate-800">
                    Cerrar
                  </a>
                </div>
              </div>
              {selSlot ? (
                slotDetail(selSlot)
              ) : (
                <p className="mt-2 text-sm text-slate-600">Elige una hora de este día en el calendario.</p>
              )}
            </>
          )}
        </div>
      </Card>

      <Card>
        <SectionTitle>Bloquear días</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Para vacaciones o días en que no atiendes. Las horas libres de esas fechas quedan bloqueadas y los
          pacientes las ven como ocupadas. Las que ya tienen reserva no cambian.
        </p>
        <form action={setRangeBlocked} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="professional_id" value={id} />
          <input type="hidden" name="semana" value={start} />
          <Field label="Desde">
            <input type="date" name="from" required defaultValue={chileToday(0)} className={inputClass} />
          </Field>
          <Field label="Hasta">
            <input type="date" name="to" required defaultValue={chileToday(0)} className={inputClass} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Motivo (opcional, solo lo ve la consulta)">
              <input name="reason" placeholder="Vacaciones, congreso, licencia…" className={inputClass} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button type="submit" name="intent" value="block">
              Bloquear fechas
            </Button>
            <button type="submit" name="intent" value="unblock" className={smallButton}>
              Desbloquear fechas
            </button>
          </div>
        </form>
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
            <input type="time" name="end" required defaultValue="18:00" className={inputClass} />
          </Field>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" name="lunch" defaultChecked /> Bloquear hora de almuerzo
            </label>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Almuerzo desde">
                <input type="time" name="lunch_start" defaultValue="13:00" className={inputClass} />
              </Field>
              <Field label="Almuerzo hasta">
                <input type="time" name="lunch_end" defaultValue="14:00" className={inputClass} />
              </Field>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Las horas de ese tramo quedan bloqueadas y los pacientes las ven ocupadas. Si ya tenías horas libres
              en ese tramo, también se bloquean; las que tienen reserva no se tocan.
            </p>
          </div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle>Tu perfil público</SectionTitle>
          <Link href={`/profesionales/${id}`} className="text-sm font-medium text-teal-700 hover:underline">
            Ver cómo lo ven los pacientes
          </Link>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Esto aparece cuando un paciente elige tu nombre para tomar hora. Tu especialidad y clínica las define la clínica.
        </p>
        <div className="mt-4">
          <PhotoUploader
            professionalId={id}
            currentUrl={photoUrl(pro.photo_path)}
            upload={uploadProfessionalPhoto}
            remove={removeProfessionalPhoto}
          />
        </div>
        <form action={updateMyProfile} className="mt-5 space-y-3">
          <input type="hidden" name="professional_id" value={id} />
          <Field label="Presentación breve">
            <textarea
              name="bio"
              defaultValue={pro.bio ?? ""}
              rows={2}
              maxLength={1000}
              className={inputClass}
              placeholder="Ej: Pediatra con enfoque en lactantes y desarrollo infantil."
            />
          </Field>
          <Field label="Formación (dónde estudiaste)">
            <textarea
              name="education"
              defaultValue={pro.education ?? ""}
              rows={3}
              maxLength={2000}
              className={inputClass}
              placeholder={"Ej: Médico Cirujano, Universidad de Chile (2010)\nEspecialidad en Pediatría, PUC (2014)"}
            />
          </Field>
          <Field label="Experiencia">
            <textarea
              name="experience"
              defaultValue={pro.experience ?? ""}
              rows={4}
              maxLength={4000}
              className={inputClass}
              placeholder="Cuéntales a tus pacientes dónde has trabajado, en qué te especializas y cómo atiendes."
            />
          </Field>
          <p className="text-xs text-slate-500">Escribe en líneas separadas para que se lea como lista.</p>
          <button className={smallButton}>Guardar perfil</button>
        </form>
      </Card>
    </>
  );
}
