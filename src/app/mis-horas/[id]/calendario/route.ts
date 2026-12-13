import { createClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/supabase/env";
import { appointmentEvent, icsFile } from "@/lib/calendar";
import type { AppointmentRow } from "@/lib/types";

/** Descarga la reserva como archivo .ics para cualquier calendario. */
export async function GET(_req: Request, ctx: RouteContext<"/mis-horas/[id]/calendario">) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Debes ingresar.", { status: 401 });

  // RLS: el paciente solo puede leer sus propias reservas.
  const { data } = await supabase
    .from("appointments")
    .select(
      "id, status, prevision, notes, slot:slots(id, professional_id, starts_at, ends_at, professional:professionals(full_name, specialty:specialties(name), clinic:clinics(name, slug, address, commune)))",
    )
    .eq("id", id)
    .eq("patient_id", auth.user.id)
    .eq("status", "confirmed")
    .maybeSingle<AppointmentRow>();

  const event = data ? appointmentEvent(data, siteUrl()) : null;
  if (!event) return new Response("No encontramos esa reserva.", { status: 404 });

  return new Response(icsFile([event]), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="hora-medica.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
