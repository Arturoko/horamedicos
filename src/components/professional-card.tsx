import Link from "next/link";
import type { Professional } from "@/lib/types";

export function ProfessionalCard({ p, showClinic = true }: { p: Professional; showClinic?: boolean }) {
  return (
    <li className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm font-medium text-teal-700">{p.specialty?.name}</p>
      <h2 className="mt-1 text-lg font-semibold">{p.full_name}</h2>
      {showClinic && p.clinic && (
        <Link href={`/clinicas/${p.clinic.slug}`} className="text-sm text-slate-500 hover:text-teal-700">
          {p.clinic.name}
        </Link>
      )}
      {p.bio && <p className="mt-2 flex-1 text-sm text-slate-600">{p.bio}</p>}
      <Link
        href={`/profesionales/${p.id}`}
        className="mt-4 inline-block self-start rounded-md bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
      >
        Ver horas
      </Link>
    </li>
  );
}
