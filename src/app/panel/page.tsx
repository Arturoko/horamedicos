import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { hasAnyRole } from "@/lib/types";
import { Card } from "@/components/ui";

export const metadata = { title: "Panel · Hora Médico" };

export default function PanelPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold">Panel de gestión</h1>
      <Suspense fallback={<p className="mt-6 text-slate-500">Cargando…</p>}>
        <PanelHome />
      </Suspense>
    </div>
  );
}

async function PanelHome() {
  const roles = await getRoles({ claim: true });
  if (!roles) redirect("/ingresar?next=/panel");

  if (!hasAnyRole(roles)) {
    return (
      <div className="mt-6 max-w-xl space-y-2 text-slate-600">
        <p>Tu cuenta no administra ninguna clínica ni agenda.</p>
        <p>
          Si eres médico o trabajas en una clínica, pide que te agreguen con el correo de esta cuenta
          y vuelve a abrir esta página.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2">
      {roles.professional && (
        <Card>
          <p className="text-sm font-medium text-teal-700">Médico</p>
          <h2 className="mt-1 font-semibold">{roles.professional.full_name}</h2>
          <p className="mt-1 text-sm text-slate-600">Abre o bloquea horas y revisa a tus pacientes.</p>
          <Link href={`/panel/agenda/${roles.professional.id}`} className="mt-3 inline-block font-medium text-teal-700">
            Mi agenda →
          </Link>
        </Card>
      )}
      {roles.clinics.map((c) => (
        <Card key={c.id}>
          <p className="text-sm font-medium text-teal-700">Clínica</p>
          <h2 className="mt-1 font-semibold">{c.name}</h2>
          <p className="mt-1 text-sm text-slate-600">Médicos, especialidades y agendas.</p>
          <Link href={`/panel/clinica/${c.id}`} className="mt-3 inline-block font-medium text-teal-700">
            Gestionar →
          </Link>
        </Card>
      ))}
      {roles.platform_admin && (
        <Card>
          <p className="text-sm font-medium text-teal-700">Administración</p>
          <h2 className="mt-1 font-semibold">Hora Médico</h2>
          <p className="mt-1 text-sm text-slate-600">Crea clínicas y asigna a sus administradores.</p>
          <Link href="/panel/admin" className="mt-3 inline-block font-medium text-teal-700">
            Clínicas →
          </Link>
        </Card>
      )}
    </div>
  );
}
