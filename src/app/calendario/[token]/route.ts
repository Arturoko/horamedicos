import { createClient } from "@/lib/supabase/server";
import { icsFile, type CalendarEvent } from "@/lib/calendar";

type FeedRow = {
  appointment_id: string;
  starts_at: string;
  ends_at: string;
  patient_name: string | null;
  prevision: string | null;
  professional_name: string;
  clinic_name: string;
  clinic_address: string | null;
  clinic_commune: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Calendario de suscripción de un médico (Google Calendar, Apple, Outlook).
 * El token es secreto: quien lo tenga ve las reservas con el nombre del paciente.
 */
export async function GET(_req: Request, ctx: RouteContext<"/calendario/[token]">) {
  const { token: raw } = await ctx.params;
  const token = raw.replace(/\.ics$/i, "");
  if (!UUID.test(token)) return new Response("Enlace no válido.", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_feed", { p_token: token });
  if (error) return new Response("No se pudo leer la agenda.", { status: 500 });
  const rows = (data ?? []) as FeedRow[];

  // Un enlace que no existe devuelve un calendario vacío, sin decir si existió.
  const name = rows[0] ? `Hora Médico · ${rows[0].professional_name}` : "Hora Médico";
  const events: CalendarEvent[] = rows.map((r) => ({
    uid: `cita-${r.appointment_id}`,
    title: `${r.patient_name || "Paciente"}${r.prevision ? ` (${r.prevision})` : ""}`,
    start: r.starts_at,
    end: r.ends_at,
    location: [r.clinic_name, r.clinic_address, r.clinic_commune].filter(Boolean).join(", "),
    details: "Reserva en Hora Médico. Detalle y cancelaciones en el Panel.",
  }));

  return new Response(icsFile(events, { name, alarm: false }), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="agenda.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
