import { Suspense } from "react";
import { Card } from "@/components/ui";
import { LogoMark } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · Hora Médico" };

export default function IngresarPage() {
  return (
    <div className="mx-auto max-w-sm py-4">
      <div className="mb-6 flex animate-fade-up flex-col items-center text-center">
        <LogoMark className="h-12 w-12 drop-shadow-md" />
        <h1 className="page-title mt-4">Ingresar</h1>
        <p className="mt-1 text-sm text-slate-500">Revisa y gestiona tus horas médicas.</p>
      </div>
      <Card>
        <Suspense>
          <LoginForm />
        </Suspense>
      </Card>
    </div>
  );
}
