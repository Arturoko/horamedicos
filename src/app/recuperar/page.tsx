import { Card } from "@/components/ui";
import { LogoMark } from "@/components/logo";
import { ResetRequestForm } from "./reset-request-form";

export const metadata = { title: "Recuperar contraseña · HoraMédicos" };

export default function RecuperarPage() {
  return (
    <div className="mx-auto max-w-sm py-4">
      <div className="mb-6 flex animate-fade-up flex-col items-center text-center">
        <LogoMark className="h-12 w-12 drop-shadow-md" />
        <h1 className="page-title mt-4">Recuperar contraseña</h1>
        <p className="mt-1 text-sm text-slate-500">Te enviamos un enlace para crear una nueva.</p>
      </div>
      <Card>
        <ResetRequestForm />
      </Card>
    </div>
  );
}
