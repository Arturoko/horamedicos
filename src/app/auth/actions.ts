"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";

export type AuthState = { error?: string; message?: string };

function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/mis-horas";
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });

  if (error) {
    return { error: "Correo o contraseña incorrectos, o falta confirmar tu correo." };
  }
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? "").trim(),
    password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback`,
      data: {
        full_name: String(formData.get("full_name") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim(),
        prevision: String(formData.get("prevision") ?? ""),
      },
    },
  });

  if (error) {
    return { error: "No pudimos crear tu cuenta. Revisa el correo e intenta de nuevo." };
  }
  if (data.session) {
    redirect("/profesionales");
  }
  // Supabase no avisa si el correo ya tiene cuenta: responde sin identidades y no envía nada.
  if (data.user && data.user.identities?.length === 0) {
    return { error: "Ese correo ya tiene una cuenta. Ingresa con tu contraseña o usa otro correo." };
  }
  return { message: "Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
