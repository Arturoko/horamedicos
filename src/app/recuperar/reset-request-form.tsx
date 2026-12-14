"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset, type AuthState } from "@/app/auth/actions";
import { Button, Field, Notice, inputClass } from "@/components/ui";

export function ResetRequestForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(requestPasswordReset, {});

  return (
    <form action={action} className="space-y-4">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.message && <Notice tone="ok">{state.message}</Notice>}
      <Field label="Correo">
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Enviando…" : "Enviar enlace"}
      </Button>
      <p className="text-center text-sm text-slate-600">
        ¿La recordaste?{" "}
        <Link href="/ingresar" className="font-medium text-teal-700">
          Ingresa
        </Link>
      </p>
    </form>
  );
}
