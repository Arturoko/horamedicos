import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { appointmentEvent, googleCalendarUrl, inviteFile } from "@/lib/calendar";
import { formatDateTime } from "@/lib/format";
import { bookingConfirmation, cancellationNotice, type Mail } from "@/lib/email";
import type { AppointmentRow } from "@/lib/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Kind = "confirmed" | "cancelled";
type Patient = { email: string; fullName: string | null };

const APPT_SELECT =
  "id, status, prevision, notes, slot:slots(id, professional_id, starts_at, ends_at, professional:professionals(full_name, specialty:specialties(name), clinic:clinics(name, slug, address, commune)))";

/** Correo de una reserva del propio paciente que inició sesión. Devuelve null si no hay datos. */
export async function patientBookingMail(supabase: Supabase, appointmentId: string, kind: Kind) {
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user?.email) return null;

  const [{ data: appt }, { data: profile }] = await Promise.all([
    supabase
      .from("appointments")
      .select(APPT_SELECT)
      .eq("id", appointmentId)
      .eq("patient_id", user.id)
      .maybeSingle<AppointmentRow>(),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle<{ full_name: string | null }>(),
  ]);
  if (!appt) return null;
  return buildMail(appt, { email: user.email, fullName: profile?.full_name?.trim() || null }, kind);
}

/**
 * Correo para el paciente de una reserva, enviado por la consulta (médico, clínica o administrador).
 * La base de datos entrega el correo del paciente solo a quien gestiona a ese profesional,
 * y solo si el paciente reservó con su cuenta.
 */
export async function staffBookingMail(supabase: Supabase, appointmentId: string, kind: Kind) {
  const [{ data: appt }, { data: contact }] = await Promise.all([
    supabase.from("appointments").select(APPT_SELECT).eq("id", appointmentId).maybeSingle<AppointmentRow>(),
    supabase
      .rpc("appointment_patient_contact", { p_appointment_id: appointmentId })
      .maybeSingle<{ email: string | null; full_name: string | null }>(),
  ]);
  if (!appt || !contact?.email) return null;
  return buildMail(appt, { email: contact.email, fullName: contact.full_name?.trim() || null }, kind);
}

function buildMail(appt: AppointmentRow, patient: Patient, kind: Kind): Mail | null {
  const slot = appt.slot;
  if (!slot) return null;
  const site = siteUrl();
  const pro = slot.professional;
  const clinic = pro?.clinic;
  const event = appointmentEvent(appt, site);
  const attendee = { email: patient.email, name: patient.fullName };
  const common = {
    patientName: patient.fullName?.split(/\s+/)[0] ?? null,
    doctor: pro?.full_name ?? "tu profesional",
    when: formatDateTime(slot.starts_at),
    misHorasUrl: `${site}/mis-horas`,
  };

  if (kind === "cancelled") {
    return cancellationNotice(patient.email, {
      ...common,
      invite: event ? inviteFile(event, attendee, "CANCEL") : null,
    });
  }
  return bookingConfirmation(patient.email, {
    ...common,
    specialty: pro?.specialty?.name ?? null,
    where: clinic ? [clinic.name, clinic.address, clinic.commune].filter(Boolean).join(", ") : null,
    prevision: appt.prevision,
    googleUrl: event ? googleCalendarUrl(event) : null,
    icsUrl: `${site}/mis-horas/${appt.id}/calendario`,
    invite: event ? inviteFile(event, attendee, "REQUEST") : null,
  });
}
