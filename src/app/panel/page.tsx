import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { hasAnyRole } from "@/lib/types";
import { Card } from "@/components/ui";

export const metadata = { title: "Panel · HoraMédicos" };

export default function PanelPage() {
  return (
    <div>
      <p className="eyebrow">Gestión</p>
      <h1 className="page-title mt-1">Panel de gestión</h1>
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
    <div className="stagger mt-6 grid gap-5 sm:grid-cols-2">
      {roles.professional && (
        <Card className="card-hover">
          <p className="eyebrow">Médico</p>
          <h2 className="mt-1 font-semibold">{roles.professional.full_name}</h2>
          <p className="mt-1 text-sm text-slate-600">Abre o bloquea horas y revisa a tus pacientes.</p>
          <Link href={`/panel/agenda/${roles.professional.id}`} className="btn btn-primary btn-sm mt-4">
            Mi agenda →
          </Link>
        </Card>
      )}
      {roles.clinics.map((c) => (
        <Card key={c.id} className="card-hover">
          <p className="eyebrow">Clínica</p>
          <h2 className="mt-1 font-semibold">{c.name}</h2>
          <p className="mt-1 text-sm text-slate-600">Médicos, especialidades y agendas.</p>
          <Link href={`/panel/clinica/${c.id}`} className="btn btn-primary btn-sm mt-4">
            Gestionar →
          </Link>
        </Card>
      ))}
      {roles.platform_admin && (
        <Card className="card-hover">
          <p className="eyebrow">Administración</p>
          <h2 className="mt-1 font-semibold">HoraMédicos</h2>
          <p className="mt-1 text-sm text-slate-600">Todas las clínicas, sus administradores, médicos y agendas, y lo que pagan por el servicio.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/panel/admin" className="btn btn-primary btn-sm">
              Clínicas →
            </Link>
            <Link href="/panel/admin/pagos" className="btn btn-secondary btn-sm">
              Pagos →
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
