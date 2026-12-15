import "server-only";

const FROM = "HoraMédicos <no-reply@horamedicos.cl>";

function esc(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}

export type Attachment = {
  filename: string;
  content: string;
  contentType: string;
};
export type Mail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Attachment[];
};

/** Envía un correo con Resend. Sin RESEND_API_KEY no envía nada y lo deja anotado. */
export async function sendMail(mail: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("Correo no enviado: falta RESEND_API_KEY en el servidor.");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        ...(mail.attachments?.length
          ? {
              attachments: mail.attachments.map((a) => ({
                filename: a.filename,
                content: Buffer.from(a.content, "utf8").toString("base64"),
                content_type: a.contentType,
              })),
            }
          : {}),
      }),
    });
    if (!res.ok) {
      console.error(
        `Resend respondió ${res.status}: ${(await res.text()).slice(0, 300)}`,
      );
      return false;
    }
    return true;
  } catch (e) {
    console.error(
      "No se pudo contactar a Resend:",
      e instanceof Error ? e.message : e,
    );
    return false;
  }
}

export type BookingInfo = {
  patientName: string | null;
  doctor: string;
  specialty: string | null;
  when: string; // "martes 16 de diciembre, 10:30"
  where: string | null;
  prevision: string | null;
  misHorasUrl: string;
  googleUrl: string | null;
  icsUrl: string;
  /** Invitación .ics (METHOD:REQUEST) que agrega la hora al calendario del paciente. */
  invite: string | null;
};

export function bookingConfirmation(to: string, b: BookingInfo): Mail {
  const hello = b.patientName ? `Hola ${b.patientName}:` : "Hola:";
  const doctor = b.specialty ? `${b.doctor} (${b.specialty})` : b.doctor;
  const rows: [string, string][] = [
    ["Profesional", doctor],
    ["Fecha y hora", b.when],
    ...(b.where ? ([["Lugar", b.where]] as [string, string][]) : []),
    ...(b.prevision
      ? ([["Previsión", b.prevision]] as [string, string][])
      : []),
  ];

  const text = [
    hello,
    "",
    "Tu hora quedó reservada.",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Para ver o cancelar tu hora: ${b.misHorasUrl}`,
    ...(!b.invite && b.googleUrl
      ? [`Agregar a Google Calendar: ${b.googleUrl}`]
      : []),
    "",
    "HoraMédicos solo agenda la hora. Si tienes dudas sobre la atención, comunícate con el centro médico.",
  ].join("\n");

  const btn = (href: string, label: string, primary: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;margin:4px 8px 4px 0;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;${
      primary
        ? "background:#0d9488;color:#ffffff"
        : "background:#f1f5f9;color:#0f172a"
    }">${esc(label)}</a>`;

  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0">
<tr><td style="padding:24px 24px 8px"><p style="margin:0;font-size:20px;font-weight:700;color:#0d9488">HoraMédicos</p></td></tr>
<tr><td style="padding:8px 24px">
<p style="margin:0 0 4px;font-size:15px">${esc(hello)}</p>
<p style="margin:0 0 16px;font-size:18px;font-weight:700">Tu hora quedó reservada.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:14px">
${rows
  .map(
    ([k, v]) =>
      `<tr><td style="padding:6px 12px 6px 0;color:#64748b;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`,
  )
  .join("")}
</table>
<p style="margin:20px 0 8px">${btn(b.misHorasUrl, "Ver o cancelar mi hora", true)}${b.invite ? "" : `${b.googleUrl ? btn(b.googleUrl, "Agregar a Google Calendar", false) : ""}${btn(b.icsUrl, "Agregar a otro calendario", false)}`}</p>
</td></tr>
<tr><td style="padding:16px 24px 24px;font-size:12px;color:#64748b">HoraMédicos solo agenda la hora. Si tienes dudas sobre la atención, comunícate con el centro médico.</td></tr>
</table></td></tr></table></body></html>`;

  return {
    to,
    subject: `Hora reservada: ${b.when} con ${b.doctor}`,
    text,
    html,
    attachments: b.invite
      ? [
          {
            filename: "hora-medica.ics",
            content: b.invite,
            contentType: "text/calendar; charset=utf-8; method=REQUEST",
          },
        ]
      : undefined,
  };
}

export function cancellationNotice(
  to: string,
  b: Pick<BookingInfo, "patientName" | "doctor" | "when" | "misHorasUrl"> & {
    invite: string | null;
  },
): Mail {
  const hello = b.patientName ? `Hola ${b.patientName}:` : "Hola:";
  const line = `Tu hora del ${b.when} con ${b.doctor} quedó cancelada.`;
  const text = [
    hello,
    "",
    line,
    "",
    `Para reservar otra hora: ${b.misHorasUrl.replace(/\/mis-horas$/, "")}`,
  ].join("\n");
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0">
<tr><td style="padding:24px 24px 8px"><p style="margin:0;font-size:20px;font-weight:700;color:#0d9488">HoraMédicos</p></td></tr>
<tr><td style="padding:8px 24px 24px">
<p style="margin:0 0 4px;font-size:15px">${esc(hello)}</p>
<p style="margin:0;font-size:16px;font-weight:600">${esc(line)}</p>
</td></tr></table></td></tr></table></body></html>`;
  return {
    to,
    subject: `Hora cancelada: ${b.when} con ${b.doctor}`,
    text,
    html,
    attachments: b.invite
      ? [
          {
            filename: "hora-medica.ics",
            content: b.invite,
            contentType: "text/calendar; charset=utf-8; method=CANCEL",
          },
        ]
      : undefined,
  };
}
