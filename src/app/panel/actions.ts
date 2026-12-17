"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/roles";
import { parseCoord } from "@/lib/geo";
import { dayKey } from "@/lib/format";
import { staffBookingMail } from "@/lib/booking-mail";
import { sendMail } from "@/lib/email";

function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}
function email(fd: FormData, key = "email") {
  return str(fd, key).toLowerCase();
}
function back(path: string, kind: "ok" | "error", msg: string): never {
  revalidatePath(path);
  redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Plataforma ---------------------------------------------------------------------

export async function createClinic(fd: FormData) {
  const path = "/panel/admin";
  const name = str(fd, "name");
  const adminEmail = email(fd, "admin_email");
  if (!name) back(path, "error", "Escribe el nombre de la clínica.");
  if (adminEmail && !EMAIL_RE.test(adminEmail)) back(path, "error", "El correo del administrador no es válido.");

  const supabase = await createClient();
  let slug = slugify(name) || "clinica";
  const { data: taken } = await supabase.from("clinics").select("id").eq("slug", slug).maybeSingle();
  if (taken) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: clinic, error } = await supabase
    .from("clinics")
    .insert({
      name,
      slug,
      commune: str(fd, "commune") || null,
      city: str(fd, "city") || null,
      address: str(fd, "address") || null,
      phone: str(fd, "phone") || null,
    })
    .select("id")
    .single();
  if (error || !clinic) back(path, "error", "No se pudo crear la clínica.");

  if (adminEmail) {
    await supabase.from("clinic_members").insert({ clinic_id: clinic.id, email: adminEmail });
  }
  back(path, "ok", `Clínica ${name} creada.`);
}

export async function setClinicActive(fd: FormData) {
  const id = str(fd, "clinic_id");
  const path = str(fd, "path") || "/panel/admin";
  const supabase = await createClient();
  const { error } = await supabase
    .from("clinics")
    .update({ active: str(fd, "active") === "true" })
    .eq("id", id);
  back(path, error ? "error" : "ok", error ? "No se pudo cambiar el estado." : "Estado actualizado.");
}

// Clínica ------------------------------------------------------------------------

export async function updateClinic(fd: FormData) {
  const id = str(fd, "clinic_id");
  const path = `/panel/clinica/${id}`;
  const name = str(fd, "name");
  if (!name) back(path, "error", "El nombre no puede quedar vacío.");
  const latitude = parseCoord(str(fd, "latitude"), 90);
  const longitude = parseCoord(str(fd, "longitude"), 180);
  if (Number.isNaN(latitude) || Number.isNaN(longitude))
    back(path, "error", "La latitud o la longitud no es válida. Usa números como -33.4372 y -70.6506.");
  if ((latitude === null) !== (longitude === null))
    back(path, "error", "Escribe la latitud y la longitud, o deja ambas vacías.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("clinics")
    .update({
      name,
      address: str(fd, "address") || null,
      commune: str(fd, "commune") || null,
      city: str(fd, "city") || null,
      latitude,
      longitude,
      phone: str(fd, "phone") || null,
      description: str(fd, "description") || null,
    })
    .eq("id", id);
  back(path, error ? "error" : "ok", error ? "No se pudieron guardar los datos." : "Datos de la clínica guardados.");
}

export async function addClinicAdmin(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const path = `/panel/clinica/${clinicId}`;
  const mail = email(fd);
  if (!EMAIL_RE.test(mail)) back(path, "error", "Escribe un correo válido.");
  const supabase = await createClient();
  const { error } = await supabase.from("clinic_members").insert({ clinic_id: clinicId, email: mail });
  back(
    path,
    error ? "error" : "ok",
    error ? "No se pudo agregar (¿ya estaba?)." : `${mail} podrá administrar la clínica al ingresar con ese correo.`,
  );
}

export async function removeClinicAdmin(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const path = `/panel/clinica/${clinicId}`;
  const supabase = await createClient();
  const { error } = await supabase.from("clinic_members").delete().eq("id", str(fd, "member_id"));
  back(path, error ? "error" : "ok", error ? "No se pudo quitar." : "Administrador quitado.");
}

async function resolveSpecialty(fd: FormData) {
  const supabase = await createClient();
  const nueva = str(fd, "new_specialty");
  if (nueva) {
    const name = nueva.charAt(0).toUpperCase() + nueva.slice(1);
    await supabase.from("specialties").upsert({ name }, { onConflict: "name", ignoreDuplicates: true });
    const { data } = await supabase.from("specialties").select("id").eq("name", name).maybeSingle();
    return data?.id ?? null;
  }
  return str(fd, "specialty_id") || null;
}

export async function addProfessional(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const path = `/panel/clinica/${clinicId}`;
  const fullName = str(fd, "full_name");
  const mail = email(fd);
  if (!fullName) back(path, "error", "Escribe el nombre del médico.");
  if (mail && !EMAIL_RE.test(mail)) back(path, "error", "El correo del médico no es válido.");
  const specialtyId = await resolveSpecialty(fd);
  if (!specialtyId) back(path, "error", "Elige o escribe una especialidad.");

  const supabase = await createClient();
  const { error } = await supabase.from("professionals").insert({
    clinic_id: clinicId,
    full_name: fullName,
    specialty_id: specialtyId,
    email: mail || null,
    bio: str(fd, "bio").slice(0, 1000) || null,
  });
  back(path, error ? "error" : "ok", error ? "No se pudo agregar (¿correo repetido?)." : `${fullName} agregado.`);
}

export async function updateProfessional(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const path = `/panel/clinica/${clinicId}`;
  const mail = email(fd);
  if (mail && !EMAIL_RE.test(mail)) back(path, "error", "El correo no es válido.");
  const specialtyId = await resolveSpecialty(fd);
  const supabase = await createClient();
  const { error } = await supabase
    .from("professionals")
    .update({
      full_name: str(fd, "full_name"),
      specialty_id: specialtyId ?? undefined,
      email: mail || null,
      bio: str(fd, "bio").slice(0, 1000) || null,
      education: str(fd, "education").slice(0, 2000) || null,
      experience: str(fd, "experience").slice(0, 4000) || null,
      active: str(fd, "active") === "on",
    })
    .eq("id", str(fd, "professional_id"));
  back(path, error ? "error" : "ok", error ? "No se pudieron guardar los cambios." : "Médico actualizado.");
}

// Agenda (médico o clínica) ----------------------------------------------------------

export async function updateMyProfile(fd: FormData) {
  const id = str(fd, "professional_id");
  const path = `/panel/agenda/${id}`;
  const supabase = await createClient();
  const { error } = await supabase
    .from("professionals")
    .update({
      bio: str(fd, "bio").slice(0, 1000) || null,
      education: str(fd, "education").slice(0, 2000) || null,
      experience: str(fd, "experience").slice(0, 4000) || null,
    })
    .eq("id", id);
  revalidatePath(`/profesionales/${id}`);
  back(path, error ? "error" : "ok", error ? "No se pudo guardar." : "Perfil guardado. Ya se ve en tu página pública.");
}

export async function setReviewHidden(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const path = `/panel/clinica/${clinicId}`;
  const hidden = str(fd, "hidden") === "true";
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_review_hidden", {
    p_review_id: str(fd, "review_id"),
    p_hidden: hidden,
  });
  const pro = str(fd, "professional_id");
  if (pro) revalidatePath(`/profesionales/${pro}`);
  back(
    path,
    error ? "error" : "ok",
    error ? "No se pudo cambiar la opinión." : hidden ? "Opinión oculta al público." : "Opinión visible otra vez.",
  );
}

export async function createSlots(fd: FormData) {
  const id = str(fd, "professional_id");
  const path = `/panel/agenda/${id}`;
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7);
  if (!weekdays.length) back(path, "error", "Elige al menos un día de la semana.");
  const lunch = str(fd, "lunch") === "on";
  const lunchStart = str(fd, "lunch_start");
  const lunchEnd = str(fd, "lunch_end");
  if (lunch && (!lunchStart || !lunchEnd)) back(path, "error", "Indica el inicio y el término del almuerzo.");
  if (lunch && lunchEnd <= lunchStart) back(path, "error", "El término del almuerzo debe ser posterior a su inicio.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_slots", {
    p_professional_id: id,
    p_from: str(fd, "from"),
    p_to: str(fd, "to"),
    p_weekdays: weekdays,
    p_start: str(fd, "start"),
    p_end: str(fd, "end"),
    p_minutes: Number(str(fd, "minutes")),
    p_lunch_start: lunch ? lunchStart : null,
    p_lunch_end: lunch ? lunchEnd : null,
  });
  if (error) back(path, "error", error.message || "No se pudieron crear las horas.");
  const r = (data ?? {}) as { creadas?: number; almuerzo_existentes?: number; con_reserva?: number };
  const n = Number(r.creadas ?? 0);
  const parts = [n === 0 ? "No se crearon horas nuevas (ya existían o eran pasadas)." : `Se crearon ${n} horas.`];
  if (lunch) {
    parts.push(`El almuerzo de ${lunchStart} a ${lunchEnd} quedó bloqueado.`);
    const skipped = Number(r.con_reserva ?? 0);
    if (skipped > 0)
      parts.push(`${skipped} ${skipped === 1 ? "hora" : "horas"} del almuerzo ya ${skipped === 1 ? "tenía" : "tenían"} reserva y no se tocaron.`);
  }
  back(path, "ok", parts.join(" "));
}

export async function deleteSlot(fd: FormData) {
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("slots")
    .delete({ count: "exact" })
    .eq("id", str(fd, "slot_id"));
  agendaBack(
    fd,
    error || !count ? "error" : "ok",
    error || !count ? "No se pudo borrar (puede tener una reserva)." : "Hora borrada.",
  );
}

export async function deleteFreeSlotsDay(fd: FormData) {
  const id = str(fd, "professional_id");
  const day = str(fd, "day"); // AAAA-MM-DD en hora de Chile
  const supabase = await createClient();
  const { data: slots } = await supabase
    .from("slots")
    .select("id, starts_at, appointments(status)")
    .eq("professional_id", id)
    .gte("starts_at", `${day}T00:00:00-06:00`)
    .lte("starts_at", `${day}T23:59:59-02:00`)
    .returns<{ id: string; starts_at: string; appointments: { status: string }[] }[]>();
  const ids = (slots ?? [])
    .filter((s) => dayKey(s.starts_at) === day && !s.appointments.some((a) => a.status === "confirmed"))
    .map((s) => s.id);
  if (!ids.length) agendaBack(fd, "error", "No había horas libres ese día.");
  const { error, count } = await supabase.from("slots").delete({ count: "exact" }).in("id", ids);
  agendaBack(fd, error ? "error" : "ok", error ? "No se pudieron borrar." : `Se borraron ${count ?? 0} horas libres.`);
}

export async function staffCancel(fd: FormData) {
  const supabase = await createClient();
  const id = str(fd, "appointment_id");
  const { error } = await supabase.rpc("staff_cancel_appointment", { p_appointment_id: id });
  if (error) agendaBack(fd, "error", "No se pudo cancelar la reserva.");
  // Si el paciente reservó con su cuenta, le avisamos por correo y se quita de su calendario.
  const mail = await staffBookingMail(supabase, id, "cancelled").catch(() => null);
  const sent = mail ? await sendMail(mail) : false;
  agendaBack(
    fd,
    "ok",
    sent
      ? "Reserva cancelada. Le avisamos al paciente por correo."
      : "Reserva cancelada. Avísale al paciente, porque no tiene correo registrado.",
  );
}

export async function resendConfirmation(fd: FormData) {
  const supabase = await createClient();
  const mail = await staffBookingMail(supabase, str(fd, "appointment_id"), "confirmed").catch(() => null);
  const sent = mail ? await sendMail(mail) : false;
  agendaBack(
    fd,
    sent ? "ok" : "error",
    sent ? "Le enviamos al paciente el correo de su reserva." : "No se pudo enviar el correo de la reserva.",
  );
}

export async function resetCalendarLink(fd: FormData) {
  const id = str(fd, "professional_id");
  const path = `/panel/agenda/${id}`;
  const supabase = await createClient();
  const { error } = await supabase.rpc("calendar_token", { p_professional_id: id, p_reset: true });
  back(
    path,
    error ? "error" : "ok",
    error ? "No se pudo cambiar el enlace." : "Enlace cambiado. El anterior dejó de funcionar; vuelve a agregar el nuevo.",
  );
}

// Bloqueos y reservas hechas por la consulta ---------------------------------------

function agendaBack(fd: FormData, kind: "ok" | "error", msg: string): never {
  const id = str(fd, "professional_id");
  const semana = str(fd, "semana");
  const path = `/panel/agenda/${id}`;
  revalidatePath(path);
  const q = new URLSearchParams();
  if (/^\d{4}-\d{2}-\d{2}$/.test(semana)) q.set("semana", semana);
  const dia = str(fd, "dia");
  if (/^\d{4}-\d{2}-\d{2}$/.test(dia)) q.set("dia", dia);
  const hora = str(fd, "hora");
  if (/^[0-9a-f-]{36}$/i.test(hora)) q.set("hora", hora);
  q.set(kind, msg);
  redirect(`${path}?${q.toString()}`);
}

export async function setSlotBlocked(fd: FormData) {
  const blocked = str(fd, "blocked") === "true";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_slots_blocked", {
    p_professional_id: str(fd, "professional_id"),
    p_slot_ids: [str(fd, "slot_id")],
    p_blocked: blocked,
    p_reason: str(fd, "reason") || null,
  });
  if (error || !data) agendaBack(fd, "error", "No se pudo cambiar (puede tener una reserva).");
  agendaBack(fd, "ok", blocked ? "Hora bloqueada. Los pacientes la verán como ocupada." : "Hora desbloqueada.");
}

export async function setRangeBlocked(fd: FormData) {
  const blocked = str(fd, "intent") !== "unblock";
  const from = str(fd, "from");
  const to = str(fd, "to") || from;
  if (!from) agendaBack(fd, "error", "Elige desde qué día.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_range_blocked", {
    p_professional_id: str(fd, "professional_id"),
    p_from: from,
    p_to: to,
    p_blocked: blocked,
    p_reason: str(fd, "reason") || null,
  });
  if (error) agendaBack(fd, "error", error.message || "No se pudo cambiar el rango.");
  const n = Number(data ?? 0);
  if (blocked) {
    agendaBack(
      fd,
      "ok",
      n === 0
        ? "No había horas libres para bloquear en esas fechas. Las horas con reserva no se bloquean."
        : `Se bloquearon ${n} horas. Las que ya tenían reserva siguen igual.`,
    );
  }
  agendaBack(fd, "ok", n === 0 ? "No había horas bloqueadas en esas fechas." : `Se desbloquearon ${n} horas.`);
}

export async function staffBook(fd: FormData) {
  const name = str(fd, "name");
  if (!name) agendaBack(fd, "error", "Escribe el nombre del paciente.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("staff_book_slot", {
    p_slot_id: str(fd, "slot_id"),
    p_name: name,
    p_phone: str(fd, "phone") || null,
    p_rut: str(fd, "rut") || null,
    p_prevision: str(fd, "prevision") || null,
    p_notes: str(fd, "notes") || null,
  });
  if (error) agendaBack(fd, "error", error.message || "No se pudo agendar.");
  agendaBack(fd, "ok", `${name} quedó agendado.`);
}

export async function deleteProfessional(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const path = `/panel/clinica/${clinicId}`;
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("professionals")
    .delete({ count: "exact" })
    .eq("id", str(fd, "professional_id"))
    .eq("clinic_id", clinicId);
  if (error || !count) {
    back(
      path,
      "error",
      "No se puede quitar porque ya tuvo reservas. Desmarca \"Visible para pacientes\" para ocultarlo sin perder el historial.",
    );
  }
  back(path, "ok", "Médico quitado.");
}
