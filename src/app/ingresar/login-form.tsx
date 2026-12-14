"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn, type AuthState } from "@/app/auth/actions";
import { Button, Field, Notice, inputClass } from "@/components/ui";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  const linkError = params.get("error") === "enlace";

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      {linkError && <Notice tone="error">El enlace no sirvió o ya venció. Intenta ingresar o pide uno nuevo.</Notice>}
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Correo">
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </Field>
      <div>
        <Field label="Contraseña">
          <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
        </Field>
        <Link href="/recuperar" className="mt-1.5 inline-block text-sm font-medium text-teal-700 hover:text-teal-800">
          ¿Olvidaste tu contraseña?
        </Link>
      </div>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
      <p className="text-center text-sm text-slate-600">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-medium text-teal-700">
          Crea una
        </Link>
      </p>
    </form>
  );
}
