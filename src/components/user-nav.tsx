import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { getRoles } from "@/lib/roles";
import { hasAnyRole } from "@/lib/types";
import { signOut } from "@/app/auth/actions";

export async function UserNav() {
  const user = await getUser();

  if (!user) {
    return (
      <>
        <Link href="/ingresar" className="nav-link">
          Ingresar
        </Link>
        <Link
          href="/registro"
          className="btn btn-primary btn-sm"
        >
          Crear cuenta
        </Link>
      </>
    );
  }

  // Vincula invitaciones por correo (clínica o médico) para mostrar el acceso al panel.
  const roles = await getRoles({ claim: true });

  return (
    <>
      {hasAnyRole(roles) && (
        <Link href="/panel" className="btn btn-secondary btn-sm">
          Panel
        </Link>
      )}
      <Link href="/mis-horas" className="nav-link">
        Mis horas
      </Link>
      <form action={signOut}>
        <button type="submit" className="cursor-pointer rounded-lg px-2 py-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800">
          Salir
        </button>
      </form>
    </>
  );
}
