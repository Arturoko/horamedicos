import Link from "next/link";
import type { Professional } from "@/lib/types";
import { DoctorAvatar } from "@/components/avatar";

export function ProfessionalCard({ p, showClinic = true }: { p: Professional; showClinic?: boolean }) {
  return (
    <li className="group card card-hover flex flex-col p-5">
      <div className="flex items-start gap-3.5">
        <DoctorAvatar
          name={p.full_name}
          photoPath={p.photo_path}
          size={56}
          className="transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3"
        />
        <div className="min-w-0">
          <p className="inline-flex rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700 ring-1 ring-teal-100">
            {p.specialty?.name ?? "Especialista"}
          </p>
          <h2 className="mt-1 text-lg leading-snug font-semibold text-slate-900">{p.full_name}</h2>
          {showClinic && p.clinic && (
            <Link href={`/clinicas/${p.clinic.slug}`} className="text-sm text-slate-500 transition-colors hover:text-teal-700">
              {p.clinic.name}
            </Link>
          )}
        </div>
      </div>
      {p.bio && <p className="mt-3 line-clamp-3 flex-1 text-sm text-slate-600">{p.bio}</p>}
      <Link href={`/profesionales/${p.id}`} className="btn btn-primary group/btn mt-5 self-start">
        Ver horas
        <span aria-hidden className="transition-transform duration-200 group-hover/btn:translate-x-1">
          →
        </span>
      </Link>
    </li>
  );
}
