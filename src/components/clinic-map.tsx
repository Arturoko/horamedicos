type Props = {
  name: string;
  address: string | null;
  commune?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

/** Mapa con la ubicación de la clínica y un enlace para llegar con Google Maps. */
export function ClinicMap({ name, address, commune, city, latitude, longitude }: Props) {
  const hasCoords = typeof latitude === "number" && typeof longitude === "number";
  const place = [address, commune, city && city !== commune ? city : null, "Chile"].filter(Boolean).join(", ");
  if (!hasCoords && !address) return null;

  let src: string;
  let destination: string;
  if (hasCoords) {
    const d = 0.004;
    const bbox = [longitude - d * 1.5, latitude - d, longitude + d * 1.5, latitude + d].map((n) => n.toFixed(6)).join(",");
    src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
    destination = `${latitude},${longitude}`;
  } else {
    src = `https://maps.google.com/maps?q=${encodeURIComponent(place)}&z=16&hl=es&output=embed`;
    destination = place;
  }
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <iframe
        title={`Mapa de ${name}`}
        src={src}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-64 w-full border-0 sm:h-80"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
        <p className="text-slate-600">{[address, commune].filter(Boolean).join(", ") || name}</p>
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary btn-sm"
        >
          Cómo llegar
        </a>
      </div>
    </section>
  );
}
