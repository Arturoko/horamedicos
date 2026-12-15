"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { monthKey, parseAmount, PAYMENT_METHODS, todayCL } from "@/lib/billing";

const PATH = "/panel/admin/pagos";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}
function back(fd: FormData, kind: "ok" | "error", msg: string): never {
  revalidatePath(PATH);
  const mes = monthKey(str(fd, "mes"));
  redirect(`${PATH}?mes=${mes}&${kind}=${encodeURIComponent(msg)}`);
}

export async function savePlan(fd: FormData) {
  const clinicId = str(fd, "clinic_id");
  const amount = parseAmount(str(fd, "monthly_amount") || "0");
  const dueDay = Number(str(fd, "due_day"));
  if (amount === null) back(fd, "error", "Escribe el monto mensual solo con números.");
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) back(fd, "error", "El día de vencimiento va del 1 al 28.");
  const supabase = await createClient();
  const { error } = await supabase.from("clinic_billing").upsert({
    clinic_id: clinicId,
    plan: str(fd, "plan").slice(0, 80) || null,
    monthly_amount: amount,
    due_day: dueDay,
    active: fd.get("active") === "on",
    notes: str(fd, "notes").slice(0, 1000) || null,
    updated_at: new Date().toISOString(),
  });
  back(fd, error ? "error" : "ok", error ? "No se pudo guardar el plan." : "Plan guardado.");
}

export async function generatePayments(fd: FormData) {
  const mes = monthKey(str(fd, "mes"));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("generate_clinic_payments", { p_period: `${mes}-01` });
  if (error) back(fd, "error", "No se pudieron generar los cobros.");
  const n = Number(data ?? 0);
  back(
    fd,
    "ok",
    n === 0
      ? "No había cobros nuevos que crear: ya existían o ninguna clínica tiene plan activo con monto."
      : `Se crearon ${n} cobro${n === 1 ? "" : "s"} pendiente${n === 1 ? "" : "s"}.`,
  );
}

export async function markPaid(fd: FormData) {
  const paidAt = str(fd, "paid_at") || todayCL();
  const method = str(fd, "method");
  if (!DATE_RE.test(paidAt)) back(fd, "error", "La fecha de pago no es válida.");
  if (!PAYMENT_METHODS.some(([k]) => k === method)) back(fd, "error", "Elige el medio de pago.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("clinic_payments")
    .update(
      {
        status: "pagado",
        paid_at: paidAt,
        method,
        reference: str(fd, "reference").slice(0, 120) || null,
        updated_at: new Date().toISOString(),
      },
      { count: "exact" },
    )
    .eq("id", str(fd, "payment_id"));
  back(fd, error || !count ? "error" : "ok", error || !count ? "No se pudo registrar el pago." : "Pago registrado.");
}

export async function setPending(fd: FormData) {
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("clinic_payments")
    .update(
      { status: "pendiente", paid_at: null, method: null, reference: null, updated_at: new Date().toISOString() },
      { count: "exact" },
    )
    .eq("id", str(fd, "payment_id"));
  back(fd, error || !count ? "error" : "ok", error || !count ? "No se pudo cambiar." : "El cobro quedó pendiente.");
}

export async function voidPayment(fd: FormData) {
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("clinic_payments")
    .update(
      { status: "anulado", paid_at: null, method: null, reference: null, updated_at: new Date().toISOString() },
      { count: "exact" },
    )
    .eq("id", str(fd, "payment_id"));
  back(fd, error || !count ? "error" : "ok", error || !count ? "No se pudo anular." : "Cobro anulado.");
}

export async function updatePayment(fd: FormData) {
  const amount = parseAmount(str(fd, "amount"));
  const due = str(fd, "due_date");
  if (amount === null) back(fd, "error", "Escribe el monto solo con números.");
  if (!DATE_RE.test(due)) back(fd, "error", "La fecha de vencimiento no es válida.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("clinic_payments")
    .update(
      { amount, due_date: due, notes: str(fd, "notes").slice(0, 1000) || null, updated_at: new Date().toISOString() },
      { count: "exact" },
    )
    .eq("id", str(fd, "payment_id"));
  back(fd, error || !count ? "error" : "ok", error || !count ? "No se pudo guardar." : "Cobro actualizado.");
}

/** Cobro de una clínica para el mes, aunque no tenga plan (por ejemplo, un monto especial). */
export async function addPayment(fd: FormData) {
  const mes = monthKey(str(fd, "mes"));
  const amount = parseAmount(str(fd, "amount"));
  const due = str(fd, "due_date");
  if (!str(fd, "clinic_id")) back(fd, "error", "Elige la clínica.");
  if (amount === null) back(fd, "error", "Escribe el monto solo con números.");
  if (!DATE_RE.test(due)) back(fd, "error", "La fecha de vencimiento no es válida.");
  const supabase = await createClient();
  const { error } = await supabase.from("clinic_payments").insert({
    clinic_id: str(fd, "clinic_id"),
    period: `${mes}-01`,
    amount,
    due_date: due,
    notes: str(fd, "notes").slice(0, 1000) || null,
  });
  if (error?.code === "23505") back(fd, "error", "Esa clínica ya tiene un cobro este mes. Edítalo en la lista.");
  back(fd, error ? "error" : "ok", error ? "No se pudo agregar el cobro." : "Cobro agregado.");
}
