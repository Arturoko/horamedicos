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
      <Field label="RUT (sin puntos, con guion)">
        <input
          name="rut"
          required
          inputMode="text"
          autoComplete="off"
          placeholder="12345678-5"
          pattern="[0-9]{7,8}-[0-9kK]"
          title="Sin puntos, con guion y dígito verificador. Ej: 12345678-5"
          className={inputClass}
        />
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
      <Field label="Repite la contraseña">
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
      </Field>
      <label className="flex items-start gap-2.5 text-sm text-slate-600">
        <input
          name="terms"
          type="checkbox"
          required
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-teal-600"
        />
        <span>
          Acepto los{" "}
          <Link href="/terminos" target="_blank" className="font-medium text-teal-700 underline-offset-2 hover:underline">
            Términos y Condiciones
          </Link>
          . Entiendo que HoraMédicos solo agenda horas y que la atención es responsabilidad de cada profesional o centro.
        </span>
      </label>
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
