import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { Card } from "@/components/ui";
import { BookForm } from "./book-form";

export const metadata = { title: "Confirmar reserva · Hora Médico" };

export default function ReservarPage({ params }: PageProps<"/reservar/[slotId]">) {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-4 text-2xl font-bold">Confirmar reserva</h1>
      <Suspense fallback={<p className="text-slate-500">Cargando…</p>}>
        <Booking params={params} />
      </Suspense>
    </div>
  );
}

type SlotWithPro = {
  id: string;
  starts_at: string;
  professional: {
    id: string;
    full_name: string;
    specialty: { name: string } | null;
    clinic: { name: string } | null;
  } | null;
};

async function Booking({ params }: { params: Promise<{ slotId: string }> }) {
  const { slotId } = await params;
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/ingresar?next=/reservar/${slotId}`);

  const { data: slot } = await supabase
    .from("slots")
    .select("id, starts_at, professional:professionals(id, full_name, specialty:specialties(name), clinic:clinics(name))")
    .eq("id", slotId)
    .maybeSingle<SlotWithPro>();
  if (!slot || !slot.professional) notFound();

  const { data: profile } = await supabase
    .from("profiles")
    .select("prevision")
    .eq("id", auth.user.id)
    .maybeSingle<{ prevision: string | null }>();

  return (
    <Card className="space-y-5">
      <div>
        <p className="text-sm text-teal-700">{slot.professional.specialty?.name}
          {slot.professional.clinic && ` · ${slot.professional.clinic.name}`}
        </p>
        <p className="text-lg font-semibold">{slot.professional.full_name}</p>
        <p className="capitalize text-slate-700">{formatDateTime(slot.starts_at)}</p>
      </div>
      <BookForm slotId={slot.id} prevision={profile?.prevision ?? null} />
      <Link href={`/profesionales/${slot.professional.id}`} className="block text-center text-sm text-slate-600">
        Elegir otra hora
      </Link>
    </Card>
  );
}
