import { Card } from "@/components/ui";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Crear cuenta · Hora Médico" };

export default function RegistroPage() {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-4 text-2xl font-bold">Crear cuenta</h1>
      <Card>
        <SignupForm />
      </Card>
    </div>
  );
}
