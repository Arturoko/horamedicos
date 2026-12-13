import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { dayKey, formatDay, formatTime } from "@/lib/format";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { Flash, NoAccess, SectionTitle, dangerLink, smallButton } from "@/components/panel";
import { createSlots, deleteFreeSlotsDay, deleteSlot, staffCancel, updateMyBio } from "../../actions";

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
        <Agenda params={params} />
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

function nextDays(n: number) {
  const now = Date.now();
  return { from: new Date(now), until: new Date(now + n * 86_400_000) };
}

async function Agenda({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const roles = await getRoles({ claim: true });
  if (!roles) redirect(`/ingresar?next=/panel/agenda/${id}`);

  const supabase = await createClient();
  const { data: pro } = await supabase
    .from("professionals")
    .select("id, full_name, bio, clinic_id, specialty:specialties(name), clinic:clinics(name)")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      full_name: string;
      bio: string | null;
      clinic_id: string;
      specialty: { name: string } | null;
      clinic: { name: string } | null;
    }>();
  if (!pro) {
    if (!roles.platform_admin && !roles.clinics.length && roles.professional?.id !== id) return <NoAccess />;
    notFound();
  }
  const isSelf = roles.professional?.id === id;
  const canManage = isSelf || roles.platform_admin || roles.clinics.some((c) => c.id === pro.clinic_id);
  if (!canManage) return <NoAccess />;

  const { from, until } = nextDays(31);
  const { data: slots } = await supabase
    .from("slots")
    .select(
      "id, starts_at, ends_at, appointments(id, status, prevision, notes, patient:profiles(full_name, phone, rut))",
    )
    .eq("professional_id", id)
    .gte("starts_at", from.toISOString())
    .lt("starts_at", until.toISOString())
    .order("starts_at")
    .returns<SlotRow[]>();

  const days = new Map<string, SlotRow[]>();
  for (const s of slots ?? []) {
    const k = dayKey(s.starts_at);
    days.set(k, [...(days.get(k) ?? []), s]);
  }
  const booked = (slots ?? []).filter((s) => s.appointments.some((a) => a.status === "confirmed")).length;

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{isSelf ? "Mi agenda" : `Agenda de ${pro.full_name}`}</h1>
        <p className="text-sm text-slate-500">
          {pro.full_name} · {pro.specialty?.name} · {pro.clinic?.name}
        </p>
      </div>

      <Card>
        <SectionTitle>Próximos 30 días</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          {slots?.length ?? 0} horas publicadas, {booked} reservadas.
        </p>
        {!days.size && <p className="mt-3 text-sm text-slate-500">No hay horas publicadas. Créalas abajo.</p>}
        <div className="mt-4 space-y-5">
          {[...days.entries()].map(([day, list]) => {
            const free = list.filter((s) => !s.appointments.some((a) => a.status === "confirmed")).length;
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
                    const appt = s.appointments.find((a) => a.status === "confirmed");
                    return (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>
                          <span className="font-medium tabular-nums">{formatTime(s.starts_at)}</span>{" "}
                          {appt ? (
                            <span className="text-slate-800">
                              · Reservada: {appt.patient?.full_name ?? "Paciente"}
                              {appt.patient?.phone && ` · ${appt.patient.phone}`}
                              {appt.prevision && ` · ${appt.prevision}`}
                              {appt.notes && <span className="block pl-12 text-slate-500">“{appt.notes}”</span>}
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
                            <button className="text-sm text-slate-500 hover:text-red-700">Borrar</button>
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
