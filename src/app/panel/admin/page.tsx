import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { Flash, NoAccess, SectionTitle, smallButton } from "@/components/panel";
import { createClinic, setClinicActive } from "../actions";

export const metadata = { title: "Clínicas · Panel · Hora Médico" };

export default function AdminPage({ searchParams }: PageProps<"/panel/admin">) {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/panel" className="text-sm text-teal-700">
          ← Panel
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Clínicas de Hora Médico</h1>
      </div>
      <Suspense fallback={<p className="text-slate-500">Cargando…</p>}>
        <Flash searchParams={searchParams} />
        <Admin />
      </Suspense>
    </div>
  );
}

type Row = {
  id: string;
  name: string;
  slug: string;
  commune: string | null;
  active: boolean;
  clinic_members: { email: string; user_id: string | null }[];
  professionals: { count: number }[];
};

async function Admin() {
  const roles = await getRoles();
  if (!roles) redirect("/ingresar?next=/panel/admin");
  if (!roles.platform_admin) return <NoAccess />;

  const supabase = await createClient();
  const { data } = await supabase
    .from("clinics")
    .select("id, name, slug, commune, active, clinic_members(email, user_id), professionals(count)")
    .order("name")
    .returns<Row[]>();

  return (
    <>
      <Card>
        <SectionTitle>Nueva clínica</SectionTitle>
        <form action={createClinic} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Nombre *">
            <input name="name" required className={inputClass} />
          </Field>
          <Field label="Comuna">
            <input name="commune" className={inputClass} />
          </Field>
          <Field label="Dirección">
            <input name="address" className={inputClass} />
          </Field>
          <Field label="Teléfono">
            <input name="phone" className={inputClass} />
          </Field>
          <Field label="Correo de quien la administrará">
            <input name="admin_email" type="email" className={inputClass} placeholder="opcional" />
          </Field>
          <div className="flex items-end">
            <Button type="submit">Crear clínica</Button>
          </div>
        </form>
      </Card>

      <section>
        <SectionTitle>Clínicas ({data?.length ?? 0})</SectionTitle>
        <ul className="mt-3 space-y-3">
          {data?.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <p className="font-semibold">
                  {c.name} {!c.active && <span className="text-sm font-normal text-slate-500">(oculta)</span>}
                </p>
                <p className="text-sm text-slate-500">
                  {c.commune ?? "Sin comuna"} · {c.professionals[0]?.count ?? 0} médicos ·{" "}
                  {c.clinic_members.length
                    ? c.clinic_members.map((m) => `${m.email}${m.user_id ? "" : " (pendiente)"}`).join(", ")
                    : "sin administrador"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={`/panel/clinica/${c.id}`} className={smallButton}>
                  Gestionar
                </Link>
                <form action={setClinicActive}>
                  <input type="hidden" name="clinic_id" value={c.id} />
                  <input type="hidden" name="active" value={String(!c.active)} />
                  <button className={smallButton}>{c.active ? "Ocultar" : "Publicar"}</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
