"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { patientBookingMail } from "@/lib/booking-mail";
import { sendMail } from "@/lib/email";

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

  // Correo con la invitación de calendario. Sale después de responder; si falla, la reserva sigue válida.
  if (typeof appointmentId === "string") {
    const mail = await patientBookingMail(
      supabase,
      appointmentId,
      "confirmed",
    ).catch(() => null);
    if (mail) after(() => sendMail(mail));
  }

  revalidatePath("/mis-horas");
  redirect("/mis-horas?reservada=1");
}
