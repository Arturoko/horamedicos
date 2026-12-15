import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { dangerLink, Flash, NoAccess, SectionTitle, smallButton } from "@/components/panel";
import {
  clp,
  methodLabel,
  monthKey,
  monthLabel,
  PAYMENT_METHODS,
  shiftMonth,
  shortDate,
  todayCL,
} from "@/lib/billing";
import { addPayment, generatePayments, markPaid, savePlan, setPending, updatePayment, voidPayment } from "./actions";

export const metadata = { title: "Pagos de clínicas · Panel · HoraMédicos" };

export default function PagosPage({ searchParams }: PageProps<"/panel/admin/pagos">) {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel/admin" className="text-sm text-teal-700">
          ← Clínicas
        </Link>
        <h1 className="page-title mt-2">Pagos de las clínicas</h1>
        <p className="mt-1 text-sm text-slate-500">
          Registro de lo que cada clínica paga por usar HoraMédicos. Aquí no se cobra nada: solo anotas los pagos que
          recibes.
        </p>
      </div>
      <Suspense fallback={<p className="text-slate-500">Cargando…</p>}>
        <Flash searchParams={searchParams} />
        <Pagos searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Clinic = {
  id: string;
  name: string;
  active: boolean;
  clinic_billing: {
    plan: string | null;
    monthly_amount: number;
    due_day: number;
    active: boolean;
    notes: string | null;
  } | null;
};

type Payment = {
  id: string;
  clinic_id: string;
  amount: number;
  due_date: string;
  status: "pendiente" | "pagado" | "anulado";
  paid_at: string | null;
  method: string | null;
  reference: string | null;
  notes: string | null;
};

type Shown = "pagado" | "pendiente" | "vencido" | "anulado";

const BADGE: Record<Shown, [string, string]> = {
  pagado: ["Pagado", "bg-teal-50 text-teal-800 ring-teal-200"],
  pendiente: ["Pendiente", "bg-amber-50 text-amber-800 ring-amber-200"],
  vencido: ["Vencido", "bg-red-50 text-red-700 ring-red-200"],
  anulado: ["Anulado", "bg-slate-100 text-slate-500 ring-slate-200"],
};

async function Pagos({ searchParams }: { searchParams: PageProps<"/panel/admin/pagos">["searchParams"] }) {
  const roles = await getRoles();
  if (!roles) redirect("/ingresar?next=/panel/admin/pagos");
  if (!roles.platform_admin) return <NoAccess />;

  const sp = await searchParams;
  const mes = monthKey(sp.mes);
  const today = todayCL();
  const supabase = await createClient();

  const [{ data: clinics }, { data: payments }, { data: overdue }] = await Promise.all([
    supabase
      .from("clinics")
      .select("id, name, active, clinic_billing(plan, monthly_amount, due_day, active, notes)")
      .order("name")
      .returns<Clinic[]>(),
    supabase
      .from("clinic_payments")
      .select("id, clinic_id, amount, due_date, status, paid_at, method, reference, notes")
      .eq("period", `${mes}-01`)
      .order("due_date")
      .returns<Payment[]>(),
    supabase
      .from("clinic_payments")
      .select("id, clinic_id, amount, period")
      .eq("status", "pendiente")
      .lt("due_date", today)
      .neq("period", `${mes}-01`)
      .order("period"),
  ]);

  const name = new Map((clinics ?? []).map((c) => [c.id, c.name]));
  const shown = (p: Payment): Shown => (p.status === "pendiente" && p.due_date < today ? "vencido" : p.status);
  const sum = (s: Shown) => (payments ?? []).filter((p) => shown(p) === s).reduce((a, p) => a + p.amount, 0);
  const list = [...(payments ?? [])].sort((a, b) => (name.get(a.clinic_id) ?? "").localeCompare(name.get(b.clinic_id) ?? ""));
  const withPlan = (clinics ?? []).filter((c) => c.clinic_billing?.active && c.clinic_billing.monthly_amount > 0);
  const missing = withPlan.filter((c) => !list.some((p) => p.clinic_id === c.id));
  const noPayment = (clinics ?? []).filter((c) => !list.some((p) => p.clinic_id === c.id));
  const defaultDue = `${mes}-05`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={`?mes=${shiftMonth(mes, -1)}`} className={smallButton} aria-label="Mes anterior">
            ←
          </Link>
          <p className="min-w-40 text-center text-lg font-semibold">{monthLabel(mes)}</p>
          <Link href={`?mes=${shiftMonth(mes, 1)}`} className={smallButton} aria-label="Mes siguiente">
            →
          </Link>
          {mes !== today.slice(0, 7) && (
            <Link href="?" className="text-sm text-teal-700">
              Mes actual
            </Link>
          )}
        </div>
        <form action={generatePayments}>
          <input type="hidden" name="mes" value={mes} />
          <Button type="submit" disabled={missing.length === 0}>
            {missing.length
              ? `Generar cobros del mes (${missing.length})`
              : "Cobros del mes al día"}
          </Button>
        </form>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Total label="Pagado" value={sum("pagado")} tone="text-teal-800" />
        <Total label="Pendiente" value={sum("pendiente")} tone="text-amber-700" />
        <Total label="Vencido" value={sum("vencido")} tone="text-red-700" />
      </div>

      {overdue && overdue.length > 0 && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          De meses anteriores quedan {overdue.length} cobro{overdue.length === 1 ? "" : "s"} vencido
          {overdue.length === 1 ? "" : "s"}:{" "}
          {overdue.map((o, i) => (
            <span key={o.id}>
              {i > 0 && ", "}
              <Link href={`?mes=${String(o.period).slice(0, 7)}`} className="font-medium underline">
                {name.get(o.clinic_id)} ({monthLabel(String(o.period).slice(0, 7)).toLowerCase()}, {clp(o.amount)})
              </Link>
            </span>
          ))}
          .
        </p>
      )}

      <section>
        <SectionTitle>Cobros de {monthLabel(mes).toLowerCase()}</SectionTitle>
        {list.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Todavía no hay cobros este mes.{" "}
            {withPlan.length
              ? "Usa «Generar cobros del mes» para crearlos según el plan de cada clínica."
              : "Primero define el plan de cada clínica más abajo, o agrega un cobro a mano."}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {list.map((p) => {
              const s = shown(p);
              return (
                <li key={p.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{name.get(p.clinic_id) ?? "Clínica"}</p>
                      <p className="text-sm text-slate-500">
                        {clp(p.amount)} · vence el {shortDate(p.due_date)}
                        {p.status === "pagado" && p.paid_at && (
                          <>
                            {" "}
                            · pagado el {shortDate(p.paid_at)}
                            {methodLabel(p.method) && ` por ${methodLabel(p.method)!.toLowerCase()}`}
                            {p.reference && ` (${p.reference})`}
                          </>
                        )}
                      </p>
                      {p.notes && <p className="mt-1 text-sm text-slate-600">{p.notes}</p>}
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${BADGE[s][1]}`}>
                      {BADGE[s][0]}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-start gap-2">
                    {p.status !== "pagado" && (
                      <details className="w-full sm:w-auto">
                        <summary className={`${smallButton} cursor-pointer list-none`}>Marcar pagado</summary>
                        <form action={markPaid} className="mt-3 grid gap-3 sm:grid-cols-4">
                          <input type="hidden" name="mes" value={mes} />
                          <input type="hidden" name="payment_id" value={p.id} />
                          <Field label="Fecha de pago">
                            <input name="paid_at" type="date" defaultValue={today} className={inputClass} />
                          </Field>
                          <Field label="Medio">
                            <select name="method" defaultValue="transferencia" className={inputClass}>
                              {PAYMENT_METHODS.map(([k, l]) => (
                                <option key={k} value={k}>
                                  {l}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Referencia">
                            <input name="reference" className={inputClass} placeholder="N° de transferencia, boleta…" />
                          </Field>
                          <div className="flex items-end">
                            <Button type="submit">Guardar pago</Button>
                          </div>
                        </form>
                      </details>
                    )}
                    <details className="w-full sm:w-auto">
                      <summary className={`${smallButton} cursor-pointer list-none`}>Editar</summary>
                      <form action={updatePayment} className="mt-3 grid gap-3 sm:grid-cols-4">
                        <input type="hidden" name="mes" value={mes} />
                        <input type="hidden" name="payment_id" value={p.id} />
                        <Field label="Monto (CLP)">
                          <input name="amount" inputMode="numeric" defaultValue={p.amount} className={inputClass} />
                        </Field>
                        <Field label="Vence">
                          <input name="due_date" type="date" defaultValue={p.due_date} className={inputClass} />
                        </Field>
                        <Field label="Nota">
                          <input name="notes" defaultValue={p.notes ?? ""} className={inputClass} />
                        </Field>
                        <div className="flex items-end">
                          <Button type="submit">Guardar</Button>
                        </div>
                      </form>
                    </details>
                    {p.status !== "pendiente" && (
                      <form action={setPending}>
                        <input type="hidden" name="mes" value={mes} />
                        <input type="hidden" name="payment_id" value={p.id} />
                        <button className={smallButton}>Volver a pendiente</button>
                      </form>
                    )}
                    {p.status !== "anulado" && (
                      <form action={voidPayment}>
                        <input type="hidden" name="mes" value={mes} />
                        <input type="hidden" name="payment_id" value={p.id} />
                        <button className={dangerLink}>Anular</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {noPayment.length > 0 && (
        <Card>
          <SectionTitle>Agregar un cobro a mano</SectionTitle>
          <p className="mt-1 text-sm text-slate-500">
            Para un monto especial este mes, o una clínica que aún no tiene plan.
          </p>
          <form action={addPayment} className="mt-4 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="mes" value={mes} />
            <Field label="Clínica *">
              <select name="clinic_id" required className={inputClass} defaultValue="">
                <option value="" disabled>
                  Elige una clínica
                </option>
                {noPayment.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Monto (CLP) *">
              <input name="amount" required inputMode="numeric" className={inputClass} placeholder="Ej: 45000" />
            </Field>
            <Field label="Vence *">
              <input name="due_date" type="date" required defaultValue={defaultDue} className={inputClass} />
            </Field>
            <Field label="Nota">
              <input name="notes" className={inputClass} />
            </Field>
            <div>
              <Button type="submit">Agregar cobro</Button>
            </div>
          </form>
        </Card>
      )}

      <section>
        <SectionTitle>Plan de cada clínica</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          El monto mensual y el día de vencimiento se usan al generar los cobros de cada mes. Cambiar un plan no
          modifica los cobros ya creados.
        </p>
        <ul className="mt-3 space-y-3">
          {(clinics ?? []).map((c) => {
            const b = c.clinic_billing;
            return (
              <li key={c.id} className="card p-4">
                <details>
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">
                      {c.name}
                      {!c.active && <span className="text-sm font-normal text-slate-500"> (oculta)</span>}
                    </span>
                    <span className="text-sm text-slate-500">
                      {b && b.monthly_amount > 0
                        ? `${b.plan ? `${b.plan} · ` : ""}${clp(b.monthly_amount)} al mes · vence el día ${b.due_day}${b.active ? "" : " · sin cobro"}`
                        : "Sin plan"}{" "}
                      <span className="text-teal-700">Editar</span>
                    </span>
                  </summary>
                  <form action={savePlan} className="mt-4 grid gap-4 sm:grid-cols-2">
                    <input type="hidden" name="mes" value={mes} />
                    <input type="hidden" name="clinic_id" value={c.id} />
                    <Field label="Nombre del plan">
                      <input name="plan" defaultValue={b?.plan ?? ""} className={inputClass} placeholder="Ej: Básico, Pro" />
                    </Field>
                    <Field label="Monto mensual (CLP)">
                      <input
                        name="monthly_amount"
                        inputMode="numeric"
                        defaultValue={b?.monthly_amount ?? 0}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Día de vencimiento (1 a 28)">
                      <input
                        name="due_day"
                        type="number"
                        min={1}
                        max={28}
                        defaultValue={b?.due_day ?? 5}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Notas">
                      <input name="notes" defaultValue={b?.notes ?? ""} className={inputClass} />
                    </Field>
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input name="active" type="checkbox" defaultChecked={b?.active ?? true} />
                      Generar cobro cada mes
                    </label>
                    <div>
                      <Button type="submit">Guardar plan</Button>
                    </div>
                  </form>
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function Total({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{clp(value)}</p>
    </div>
  );
}
