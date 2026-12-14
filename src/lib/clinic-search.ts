import { createClient } from "@/lib/supabase/server";
import { clinicCity } from "@/lib/geo";
import type { ClinicPoint } from "@/components/nearby-clinics";

/** Clínicas visibles con su ciudad y ubicación, y la lista de ciudades para el filtro. */
export async function loadClinicPoints() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("clinics")
    .select("id, name, slug, address, commune, city, latitude, longitude")
    .eq("active", true)
    .order("name")
    .returns<
      {
        id: string;
        name: string;
        slug: string;
        address: string | null;
        commune: string | null;
        city: string | null;
        latitude: number | null;
        longitude: number | null;
      }[]
    >();
  const points: ClinicPoint[] = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    address: c.address,
    place: [c.commune, c.city && c.city !== c.commune ? c.city : null].filter(Boolean).join(", "),
    latitude: c.latitude,
    longitude: c.longitude,
  }));
  const cities = [...new Set((data ?? []).map(clinicCity).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  return { points, cities, rows: data ?? [] };
}

/** Compara ciudades sin importar mayúsculas ni tildes. */
export function sameCity(a: string, b: string) {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  return norm(a) === norm(b);
}
