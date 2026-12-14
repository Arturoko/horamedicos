"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { TERMS_VERSION } from "@/lib/terms";
import { normalizeRut } from "@/lib/rut";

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
  if (password !== String(formData.get("confirm") ?? "")) {
    return { error: "Las contraseñas no coinciden." };
  }
  const rutInput = String(formData.get("rut") ?? "");
  const rut = normalizeRut(rutInput);
  if (!rut) {
    return {
      error: /\./.test(rutInput)
        ? "Escribe el RUT sin puntos, con guion y dígito verificador. Ej: 12345678-5."
        : "Ese RUT no es válido. Revisa los números y el dígito verificador.",
    };
  }
  if (formData.get("terms") !== "on") {
    return { error: "Para crear tu cuenta debes aceptar los Términos y Condiciones." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? "").trim(),
    password,
    options: {
      emailRedirectTo: `${siteUrl()}/auth/callback`,
      data: {
        full_name: String(formData.get("full_name") ?? "").trim(),
        rut,
        phone: String(formData.get("phone") ?? "").trim(),
        prevision: String(formData.get("prevision") ?? ""),
        // Registro de la aceptación de los Términos y Condiciones.
        terms_version: TERMS_VERSION,
        terms_accepted_at: new Date().toISOString(),
      },
    },
  });

  if (error) {
    // Lo único que hace fallar el perfil nuevo es un RUT ya registrado (índice único).
    if (/database error saving new user/i.test(error.message)) {
      return { error: "Ese RUT ya tiene una cuenta. Ingresa con ella o recupera tu contraseña." };
    }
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

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Escribe tu correo." };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl()}/auth/callback?next=/nueva-clave`,
  });
  if (error?.status === 429) {
    return { error: "Pediste varios correos seguidos. Espera unos minutos e intenta de nuevo." };
  }
  // Mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados.
  return {
    message: "Si ese correo tiene una cuenta, te enviamos un enlace para crear una nueva contraseña. Revisa también Spam.",
  };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }
  if (password !== confirm) {
    return { error: "Las contraseñas no coinciden." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return { error: "El enlace venció. Pide uno nuevo en Recuperar contraseña." };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "La nueva contraseña debe ser distinta de la anterior."
          : "No pudimos cambiar tu contraseña. Intenta de nuevo.",
    };
  }
  redirect("/mis-horas?clave=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
