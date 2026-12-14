import { Card } from "@/components/ui";
import { LogoMark } from "@/components/logo";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Crear cuenta · HoraMédicos" };

export default function RegistroPage() {
  return (
    <div className="mx-auto max-w-sm py-4">
      <div className="mb-6 flex animate-fade-up flex-col items-center text-center">
        <LogoMark className="h-12 w-12 drop-shadow-md" />
        <h1 className="page-title mt-4">Crear cuenta</h1>
        <p className="mt-1 text-sm text-slate-500">Reserva tus horas en un par de clics.</p>
      </div>
      <Card>
        <SignupForm />
      </Card>
    </div>
  );
}
