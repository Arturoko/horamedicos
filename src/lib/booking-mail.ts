import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import {
  appointmentEvent,
  googleCalendarUrl,
  inviteFile,
} from "@/lib/calendar";
import { formatDateTime } from "@/lib/format";
import {
  bookingConfirmation,
  cancellationNotice,
  type Mail,
} from "@/lib/email";
import type { AppointmentRow } from "@/lib/types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const APPT_SELECT =
  "id, status, prevision, notes, slot:slots(id, professional_id, starts_at, ends_at, professional:professionals(full_name, specialty:specialties(name), clinic:clinics(name, slug, address, commune)))";

/** Arma el correo de una reserva del propio paciente que inició sesión. Devuelve null si no hay datos. */
export async function patientBookingMail(
  supabase: Supabase,
  appointmentId: string,
  kind: "confirmed" | "cancelled",
): Promise<Mail | null> {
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
    supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle<{ full_name: string | null }>(),
  ]);
  const slot = appt?.slot;
  if (!appt || !slot) return null;

  const site = siteUrl();
  const pro = slot.professional;
  const clinic = pro?.clinic;
  const event = appointmentEvent(appt, site);
  const fullName = profile?.full_name?.trim() || null;
  const attendee = { email: user.email, name: fullName };
  const common = {
    patientName: fullName?.split(/\s+/)[0] ?? null,
    doctor: pro?.full_name ?? "tu profesional",
    when: formatDateTime(slot.starts_at),
    misHorasUrl: `${site}/mis-horas`,
  };

  if (kind === "cancelled") {
    return cancellationNotice(user.email, {
      ...common,
      invite: event ? inviteFile(event, attendee, "CANCEL") : null,
    });
  }
  return bookingConfirmation(user.email, {
    ...common,
    specialty: pro?.specialty?.name ?? null,
    where: clinic
      ? [clinic.name, clinic.address, clinic.commune].filter(Boolean).join(", ")
      : null,
    prevision: appt.prevision,
    googleUrl: event ? googleCalendarUrl(event) : null,
    icsUrl: `${site}/mis-horas/${appt.id}/calendario`,
    invite: event ? inviteFile(event, attendee, "REQUEST") : null,
  });
}
