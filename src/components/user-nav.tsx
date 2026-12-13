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
        <Link href="/ingresar" className="hover:text-teal-700">
          Ingresar
        </Link>
        <Link
          href="/registro"
          className="rounded-md bg-teal-600 px-3 py-1.5 font-medium text-white hover:bg-teal-700"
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
        <Link href="/panel" className="font-medium text-teal-700 hover:text-teal-800">
          Panel
        </Link>
      )}
      <Link href="/mis-horas" className="hover:text-teal-700">
        Mis horas
      </Link>
      <form action={signOut}>
        <button type="submit" className="text-slate-500 hover:text-slate-800">
          Salir
        </button>
      </form>
    </>
  );
}
