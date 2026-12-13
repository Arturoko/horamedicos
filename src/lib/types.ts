export type Professional = {
  id: string;
  full_name: string;
  specialty: string;
  bio: string | null;
};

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
  slot: (Slot & { professional: Pick<Professional, "full_name" | "specialty"> | null }) | null;
};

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
