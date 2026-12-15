import { dayKey } from "@/lib/format";

/** Días como claves AAAA-MM-DD (hora de Chile). La aritmética se hace en UTC sobre la fecha sola. */
function toDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function toKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function isDayKey(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !Number.isNaN(toDate(v).getTime())
  );
}

export function addDays(key: string, n: number) {
  const d = toDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return toKey(d);
}

/** Lunes de la semana que contiene el día. */
export function weekStart(key: string) {
  const dow = (toDate(key).getUTCDay() + 6) % 7; // 0 = lunes
  return addDays(key, -dow);
}

export function weekDays(start: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function todayKey() {
  return dayKey(new Date().toISOString());
}

const WEEKDAY = new Intl.DateTimeFormat("es-CL", {
  weekday: "short",
  timeZone: "UTC",
});
const DAYMONTH = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const LONG = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

export function dayHeader(key: string) {
  const d = toDate(key);
  return {
    weekday: WEEKDAY.format(d).replace(".", ""),
    date: DAYMONTH.format(d).replace(".", ""),
  };
}

export function weekLabel(start: string) {
  return `${LONG.format(toDate(start))} al ${LONG.format(toDate(addDays(start, 6)))}`;
}

/** Agrupa elementos con starts_at por día de Chile. */
export function groupByDay<T extends { starts_at: string }>(items: T[]) {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = dayKey(it.starts_at);
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return map;
}

// Google Calendar e iCalendar ---------------------------------------------------

export type CalendarEvent = {
  uid: string;
  title: string;
  start: string; // ISO
  end: string; // ISO
  details?: string;
  location?: string;
};

/** 2026-12-14T12:00:00.000Z -> 20261214T120000Z */
function utcStamp(iso: string) {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Enlace que abre Google Calendar con el evento listo para guardar. */
export function googleCalendarUrl(ev: CalendarEvent) {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${utcStamp(ev.start)}/${utcStamp(ev.end)}`,
    ctz: "America/Santiago",
  });
  if (ev.details) p.set("details", ev.details);
  if (ev.location) p.set("location", ev.location);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

function icsText(s: string) {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Corta líneas a 75 octetos como pide el formato iCalendar. */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) {
      out.push(cur);
      cur = " " + ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
}

/** Archivo .ics (Google Calendar, Apple Calendar, Outlook). */
export function icsFile(
  events: CalendarEvent[],
  opts: { name?: string; alarm?: boolean } = {},
) {
  const { name, alarm = true } = opts;
  const now = utcStamp(new Date().toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HoraMedicos//horamedicos.cl//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(name
      ? [
          `X-WR-CALNAME:${icsText(name)}`,
          "X-WR-TIMEZONE:America/Santiago",
          "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
          "X-PUBLISHED-TTL:PT1H",
        ]
      : []),
  ];
  for (const ev of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.uid}@horamedicos.cl`,
      `DTSTAMP:${now}`,
      `DTSTART:${utcStamp(ev.start)}`,
      `DTEND:${utcStamp(ev.end)}`,
      `SUMMARY:${icsText(ev.title)}`,
      ...(ev.details ? [`DESCRIPTION:${icsText(ev.details)}`] : []),
      ...(ev.location ? [`LOCATION:${icsText(ev.location)}`] : []),
      ...(alarm
        ? [
            "BEGIN:VALARM",
            "TRIGGER:-PT2H",
            "ACTION:DISPLAY",
            `DESCRIPTION:${icsText(ev.title)}`,
            "END:VALARM",
          ]
        : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

type ApptLike = {
  id: string;
  slot: {
    starts_at: string;
    ends_at: string;
    professional: {
      full_name: string;
      specialty: { name: string } | null;
      clinic: {
        name: string;
        address?: string | null;
        commune?: string | null;
      } | null;
    } | null;
  } | null;
};

/** Evento de calendario de una reserva, visto por el paciente. */
export function appointmentEvent(
  a: ApptLike,
  site: string,
): CalendarEvent | null {
  const s = a.slot;
  if (!s) return null;
  const pro = s.professional;
  const clinic = pro?.clinic;
  const where = clinic
    ? [clinic.name, clinic.address, clinic.commune].filter(Boolean).join(", ")
    : undefined;
  return {
    uid: `cita-${a.id}`,
    title: `Hora médica: ${pro?.full_name ?? "profesional"}${pro?.specialty ? ` (${pro.specialty.name})` : ""}`,
    start: s.starts_at,
    end: s.ends_at,
    location: where,
    details: `Reservada en HoraMédicos. Para ver o cancelar tu hora: ${site}/mis-horas`,
  };
}

/** Enlaces para suscribirse a la agenda de un médico. */
export function feedLinks(site: string, token: string) {
  const https = `${site}/calendario/${token}`;
  const webcal = https.replace(/^https?:\/\//, "webcal://");
  return {
    https,
    webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
  };
}

/**
 * Invitación iCalendar para enviar por correo. Con METHOD:REQUEST, Gmail y Outlook agregan la hora
 * al calendario de quien la recibe; con METHOD:CANCEL la quitan (mismo UID, SEQUENCE mayor).
 */
export function inviteFile(
  ev: CalendarEvent,
  attendee: { email: string; name?: string | null },
  method: "REQUEST" | "CANCEL",
) {
  const now = utcStamp(new Date().toISOString());
  const cancel = method === "CANCEL";
  const cn = (s: string) => s.replace(/["\;,:\r\n]/g, " ").trim();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HoraMedicos//horamedicos.cl//ES",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${ev.uid}@horamedicos.cl`,
    `SEQUENCE:${cancel ? 1 : 0}`,
    `DTSTAMP:${now}`,
    `DTSTART:${utcStamp(ev.start)}`,
    `DTEND:${utcStamp(ev.end)}`,
    `SUMMARY:${icsText(ev.title)}`,
    ...(ev.details ? [`DESCRIPTION:${icsText(ev.details)}`] : []),
    ...(ev.location ? [`LOCATION:${icsText(ev.location)}`] : []),
    "ORGANIZER;CN=HoraMédicos:mailto:no-reply@horamedicos.cl",
    `ATTENDEE;CN=${cn(attendee.name || attendee.email)};ROLE=REQ-PARTICIPANT;PARTSTAT=${cancel ? "DECLINED" : "ACCEPTED"};RSVP=FALSE:mailto:${attendee.email}`,
    `STATUS:${cancel ? "CANCELLED" : "CONFIRMED"}`,
    "TRANSP:OPAQUE",
    ...(cancel
      ? []
      : [
          "BEGIN:VALARM",
          "TRIGGER:-PT2H",
          "ACTION:DISPLAY",
          `DESCRIPTION:${icsText(ev.title)}`,
          "END:VALARM",
        ]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
