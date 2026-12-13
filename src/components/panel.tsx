import Link from "next/link";
import { Notice } from "@/components/ui";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Muestra el mensaje que dejó la última acción (?ok= o ?error=). */
export async function Flash({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  if (typeof sp.error === "string") return <Notice tone="error">{sp.error}</Notice>;
  if (typeof sp.ok === "string") return <Notice tone="ok">{sp.ok}</Notice>;
  return null;
}

export function NoAccess() {
  return (
    <div className="mt-6 space-y-2 text-slate-600">
      <p>No tienes acceso a esta sección con tu cuenta.</p>
      <p>
        Si tu clínica te invitó, ingresa con el mismo correo que te registraron.{" "}
        <Link href="/panel" className="font-medium text-teal-700">
          Volver al panel
        </Link>
      </p>
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-lg font-semibold">{children}</h2>;
}

export const smallButton =
  "rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50";
export const dangerLink = "text-sm font-medium text-red-700 hover:underline";
