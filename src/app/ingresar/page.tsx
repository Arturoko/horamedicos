import { Suspense } from "react";
import { Card } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · Hora Médico" };

export default function IngresarPage() {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Ingresar</h1>
      <Card>
        <Suspense>
          <LoginForm />
        </Suspense>
      </Card>
    </div>
  );
}
