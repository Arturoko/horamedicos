export type Clinic = {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  commune: string | null;
  phone: string | null;
  description: string | null;
  active: boolean;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  logo_path?: string | null;
  cover_path?: string | null;
};

export type Specialty = { id: string; name: string };

export type Professional = {
  id: string;
  full_name: string;
  bio: string | null;
  education?: string | null;
  experience?: string | null;
  photo_path?: string | null;
  specialty: Pick<Specialty, "name"> | null;
  clinic: (Pick<Clinic, "name" | "slug"> & Partial<Pick<Clinic, "address" | "commune">>) | null;
};

/** Columnas para leer un profesional con su especialidad y clínica. */
export const PROFESSIONAL_SELECT =
  "id, full_name, bio, photo_path, specialty:specialties(name), clinic:clinics(name, slug)";

export type Slot = {
  id: string;
  professional_id: string;
  starts_at: string;
  ends_at: string;
};

export type AppointmentRow = {
  id: string;
  status: "confirmed" | "cancelled";
  prevision: string | null;
  notes: string | null;
  slot:
    | (Slot & {
        professional: Pick<Professional, "full_name" | "specialty" | "clinic"> | null;
      })
    | null;
};

export type Roles = {
  platform_admin: boolean;
  clinics: { id: string; name: string }[];
  professional: { id: string; full_name: string; clinic_id: string } | null;
};

export function hasAnyRole(r: Roles | null) {
  return Boolean(r && (r.platform_admin || r.clinics.length > 0 || r.professional));
}

/** Separa las reservas vigentes futuras de las pasadas o canceladas. */
export function splitAppointments(data: AppointmentRow[]) {
  const now = Date.now();
  const rows = data.filter((a) => a.slot);
  const upcoming = rows
    .filter((a) => a.status === "confirmed" && new Date(a.slot!.starts_at).getTime() > now)
    .sort((a, b) => a.slot!.starts_at.localeCompare(b.slot!.starts_at));
  const past = rows.filter((a) => !upcoming.includes(a));
  return { upcoming, past };
}
