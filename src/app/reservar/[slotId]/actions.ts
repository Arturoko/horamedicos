"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type BookState = { error?: string };

export async function bookSlot(_prev: BookState, formData: FormData): Promise<BookState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("book_slot", {
    p_slot_id: String(formData.get("slot_id") ?? ""),
    p_prevision: String(formData.get("prevision") ?? ""),
    p_notes: String(formData.get("notes") ?? ""),
  });

  if (error) {
    return { error: error.message || "No pudimos reservar esa hora." };
  }

  revalidatePath("/mis-horas");
  redirect("/mis-horas?reservada=1");
}
