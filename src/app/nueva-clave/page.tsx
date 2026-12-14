import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card, Notice } from "@/components/ui";
import { LogoMark } from "@/components/logo";
import { NewPasswordForm } from "./new-password-form";

export const metadata = { title: "Nueva contraseña · HoraMédicos" };

export default function NuevaClavePage() {
  return (
    <div className="mx-auto max-w-sm py-4">
      <div className="mb-6 flex animate-fade-up flex-col items-center text-center">
        <LogoMark className="h-12 w-12 drop-shadow-md" />
        <h1 className="page-title mt-4">Nueva contraseña</h1>
        <p className="mt-1 text-sm text-slate-500">Elige una contraseña de al menos 8 caracteres.</p>
      </div>
      <Card>
        <Suspense fallback={<p className="text-sm text-slate-500">Cargando…</p>}>
          <Content />
        </Suspense>
      </Card>
    </div>
  );
}

async function Content() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return (
      <div className="space-y-4">
        <Notice tone="error">El enlace venció o ya se usó. Pide uno nuevo.</Notice>
        <Link href="/recuperar" className="btn btn-primary w-full">
          Pedir otro enlace
        </Link>
      </div>
    );
  }
  return <NewPasswordForm email={data.user.email ?? ""} />;
}
