"use client";

import { useActionState } from "react";
import { bookSlot, type BookState } from "./actions";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { PREVISIONES } from "@/lib/prevision";

export function BookForm({ slotId, prevision }: { slotId: string; prevision: string | null }) {
  const [state, action, pending] = useActionState<BookState, FormData>(bookSlot, {});

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="slot_id" value={slotId} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="Previsión">
        <select name="prevision" defaultValue={prevision ?? "Fonasa"} className={inputClass}>
          {PREVISIONES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <Field label="Motivo de la consulta (opcional)">
        <textarea name="notes" rows={3} maxLength={500} className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Reservando…" : "Confirmar reserva"}
      </Button>
    </form>
  );
}
