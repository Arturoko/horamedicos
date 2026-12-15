"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function cancelAppointment(formData: FormData) {
  const supabase = await createClient();
  await supabase.rpc("cancel_appointment", {
    p_appointment_id: String(formData.get("appointment_id") ?? ""),
  });
  revalidatePath("/mis-horas");
}

export async function submitReview(formData: FormData) {
  const rating = Number(formData.get("rating"));
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 1000);
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_review", {
    p_appointment_id: String(formData.get("appointment_id") ?? ""),
    p_rating: rating,
    p_comment: comment,
  });
  const pro = String(formData.get("professional_id") ?? "");
  if (pro) revalidatePath(`/profesionales/${pro}`);
  revalidatePath("/mis-horas");
  redirect(error ? "/mis-horas?opinion=error" : "/mis-horas?opinion=ok");
}
