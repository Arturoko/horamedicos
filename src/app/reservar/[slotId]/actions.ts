"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { appointmentEvent, googleCalendarUrl } from "@/lib/calendar";
import { formatDateTime } from "@/lib/format";
import { bookingConfirmation, sendMail } from "@/lib/email";
import type { AppointmentRow } from "@/lib/types";

export type BookState = { error?: string };

export async function bookSlot(
  _prev: BookState,
  formData: FormData,
): Promise<BookState> {
  const supabase = await createClient();
  const { data: appointmentId, error } = await supabase.rpc("book_slot", {
    p_slot_id: String(formData.get("slot_id") ?? ""),
    p_prevision: String(formData.get("prevision") ?? ""),
    p_notes: String(formData.get("notes") ?? ""),
  });

  if (error) {
    return { error: error.message || "No pudimos reservar esa hora." };
  }

  // El correo sale después de responder, para no demorar la reserva. Si falla, la reserva sigue válida.
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (user?.email && typeof appointmentId === "string") {
    const email = user.email;
    const [{ data: appt }, { data: profile }] = await Promise.all([
      supabase
        .from("appointments")
        .select(
          "id, status, prevision, notes, slot:slots(id, professional_id, starts_at, ends_at, professional:professionals(full_name, specialty:specialties(name), clinic:clinics(name, slug, address, commune)))",
        )
        .eq("id", appointmentId)
        .eq("patient_id", user.id)
        .maybeSingle<AppointmentRow>(),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle<{ full_name: string | null }>(),
    ]);
    const site = siteUrl();
    const slot = appt?.slot;
    if (appt && slot) {
      const pro = slot.professional;
      const clinic = pro?.clinic;
      const event = appointmentEvent(appt, site);
      const firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? null;
      const mail = bookingConfirmation(email, {
        patientName: firstName,
        doctor: pro?.full_name ?? "tu profesional",
        specialty: pro?.specialty?.name ?? null,
        when: formatDateTime(slot.starts_at),
        where: clinic
          ? [clinic.name, clinic.address, clinic.commune]
              .filter(Boolean)
              .join(", ")
          : null,
        prevision: appt.prevision,
        misHorasUrl: `${site}/mis-horas`,
        googleUrl: event ? googleCalendarUrl(event) : null,
        icsUrl: `${site}/mis-horas/${appt.id}/calendario`,
      });
      after(() => sendMail(mail));
    }
  }

  revalidatePath("/mis-horas");
  redirect("/mis-horas?reservada=1");
}
