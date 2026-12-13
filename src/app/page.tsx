import Link from "next/link";

const PASOS = [
  { titulo: "Elige clínica y profesional", texto: "Filtra por especialidad o por clínica." },
  { titulo: "Escoge el día y la hora", texto: "Solo ves las horas que están libres." },
  { titulo: "Confirma tu reserva", texto: "Queda en Mis horas y puedes cancelarla." },
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-teal-700 px-6 py-14 text-white sm:px-12">
        <h1 className="text-3xl font-bold sm:text-4xl">Reserva tu hora médica en línea</h1>
        <p className="mt-3 max-w-xl text-teal-50">
          Sin llamadas ni filas. Elige profesional, día y hora, y recibe tu reserva al instante.
        </p>
        <Link
          href="/profesionales"
          className="mt-6 inline-block rounded-md bg-white px-5 py-2.5 font-semibold text-teal-800 hover:bg-teal-50"
        >
          Reservar una hora
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {PASOS.map((p, i) => (
          <div key={p.titulo} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-semibold text-teal-700">Paso {i + 1}</p>
            <h2 className="mt-1 font-semibold">{p.titulo}</h2>
            <p className="mt-1 text-sm text-slate-600">{p.texto}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">¿Tienes una clínica o atiendes pacientes?</h2>
        <p className="mt-1 text-sm text-slate-600">
          Cada clínica administra a sus médicos y especialidades, y cada médico publica y gestiona su propia
          agenda desde el Panel. Si tu clínica ya te registró, crea tu cuenta con ese mismo correo.
        </p>
        <Link href="/clinicas" className="mt-3 inline-block text-sm font-medium text-teal-700">
          Ver clínicas
        </Link>
      </section>
    </div>
  );
}
