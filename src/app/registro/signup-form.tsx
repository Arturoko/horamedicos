"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUp, type AuthState } from "@/app/auth/actions";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { PREVISIONES } from "@/lib/prevision";

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});

  if (state.message) {
    return <Notice tone="ok">{state.message}</Notice>;
  }

  return (
    <form action={action} className="space-y-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Nombre completo">
        <input name="full_name" required autoComplete="name" className={inputClass} />
      </Field>
      <Field label="Teléfono">
        <input name="phone" type="tel" autoComplete="tel" placeholder="+56 9 1234 5678" className={inputClass} />
      </Field>
      <Field label="Previsión">
        <select name="prevision" defaultValue="Fonasa" className={inputClass}>
          {PREVISIONES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <Field label="Correo">
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </Field>
      <Field label="Contraseña (mínimo 8 caracteres)">
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
      <p className="text-center text-sm text-slate-600">
        ¿Ya tienes cuenta?{" "}
        <Link href="/ingresar" className="font-medium text-teal-700">
          Ingresa
        </Link>
      </p>
    </form>
  );
}
