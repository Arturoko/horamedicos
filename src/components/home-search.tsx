import { loadClinicPoints } from "@/lib/clinic-search";
import { NearbyClinics } from "@/components/nearby-clinics";
import { inputClass } from "@/components/ui";

/** Buscador del inicio: médico por nombre o especialidad, clínicas por ciudad y por cercanía. */
export async function HomeSearch() {
  const { points, cities } = await loadClinicPoints();
  const cityOptions = cities.map((c) => (
    <option key={c} value={c}>
      {c}
    </option>
  ));
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form action="/profesionales" className="card p-6">
        <h3 className="font-semibold text-slate-900">Busca un médico</h3>
        <p className="mt-1 text-sm text-slate-600">Por nombre o por la especialidad que necesitas.</p>
        <div className="mt-4 space-y-3">
          <input
            type="search"
            name="q"
            placeholder="Ej: pediatría, Camila Rojas"
            aria-label="Nombre o especialidad"
            className={inputClass}
          />
          <select name="ciudad" defaultValue="" aria-label="Ciudad" className={inputClass}>
            <option value="">En cualquier ciudad</option>
            {cityOptions}
          </select>
          <button className="btn btn-primary">Buscar médico</button>
        </div>
      </form>

      <div className="card p-6">
        <h3 className="font-semibold text-slate-900">Clínicas en tu ciudad</h3>
        <p className="mt-1 text-sm text-slate-600">Elige tu ciudad o usa tu ubicación para ver las más cercanas.</p>
        <form action="/clinicas" className="mt-4 flex flex-wrap gap-3">
          <select name="ciudad" defaultValue="" aria-label="Ciudad" className={`${inputClass} flex-1`}>
            <option value="">Todas las ciudades</option>
            {cityOptions}
          </select>
          <button className="btn btn-secondary">Ver clínicas</button>
        </form>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <NearbyClinics clinics={points} />
        </div>
      </div>
    </div>
  );
}
