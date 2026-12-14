import { Suspense } from "react";
import Link from "next/link";
import { HomeSearch } from "@/components/home-search";
import { LogoMark } from "@/components/logo";

const PASOS = [
  { titulo: "Elige clínica y profesional", texto: "Filtra por especialidad o por clínica y revisa quién atiende." },
  { titulo: "Escoge el día y la hora", texto: "Ves la semana completa con las horas que están libres." },
  { titulo: "Confirma tu reserva", texto: "Te llega un correo y la hora queda en Mis horas." },
];

const VENTAJAS = [
  {
    titulo: "Agenda en tiempo real",
    texto: "Solo aparecen las horas disponibles, sin llamadas ni esperas.",
    icon: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  },
  {
    titulo: "Sincroniza con Google Calendar",
    texto: "Agrega tu hora al calendario del teléfono con un toque.",
    icon: "M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z",
  },
  {
    titulo: "Panel para clínicas y médicos",
    texto: "Cada clínica gestiona a sus médicos y cada médico su propia agenda.",
    icon: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M10 10h4M12 8v4",
  },
];

const HORAS = ["09:00", "09:30", "10:30", "11:00", "15:00", "16:30"];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="space-y-20">
      <section className="relative -mt-2 overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-900 px-6 py-14 text-white shadow-2xl shadow-teal-900/20 sm:px-12 sm:py-20">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-cyan-300/10 blur-3xl" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]"
        />

        <div className="relative grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
              <span className="h-2 w-2 animate-pulse-ring rounded-full bg-emerald-300" />
              Horas disponibles esta semana
            </span>
            <h1 className="mt-5 text-4xl leading-[1.1] font-bold tracking-tight sm:text-5xl">
              Tu hora médica,
              <br />
              <span className="bg-gradient-to-r from-teal-100 to-cyan-200 bg-clip-text text-transparent">en un par de clics.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-teal-50/90">
              Elige profesional, día y hora, y recibe tu reserva al instante. Sin llamadas ni filas.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/profesionales" className="btn btn-light btn-lg group">
                Reservar una hora
                <span aria-hidden className="transition-transform duration-200 group-hover:translate-x-1">
                  →
                </span>
              </Link>
              <Link href="/clinicas" className="btn btn-ghost-light btn-lg">
                Ver clínicas
              </Link>
            </div>
          </div>

          <div aria-hidden className="relative hidden lg:block">
            <div className="animate-float rounded-2xl border border-white/20 bg-white p-5 text-slate-800 shadow-2xl shadow-black/20">
              <div className="flex items-center gap-3">
                <LogoMark className="h-10 w-10" />
                <div>
                  <p className="text-xs font-medium text-teal-700">Medicina general</p>
                  <p className="font-semibold">Elige tu hora</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {HORAS.map((h, i) => (
                  <span
                    key={h}
                    className={`rounded-lg border px-2 py-1.5 text-center text-sm font-semibold tabular-nums ${
                      i === 2 ? "border-teal-600 bg-teal-600 text-white shadow-md shadow-teal-700/30" : "border-teal-200 bg-teal-50/60 text-teal-800"
                    }`}
                  >
                    {h}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-500">Reserva confirmada</span>
                <span className="font-semibold text-emerald-600">✓</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section>
        <p className="eyebrow text-center">Encuentra tu hora</p>
        <h2 className="mt-2 text-center text-3xl font-bold tracking-tight">Busca médico o clínica</h2>
        <div className="mt-8">
          <Suspense fallback={<p className="text-center text-slate-500">Cargando buscador…</p>}>
            <HomeSearch />
          </Suspense>
        </div>
      </section>

      <section>
        <p className="eyebrow text-center">Cómo funciona</p>
        <h2 className="mt-2 text-center text-3xl font-bold tracking-tight">Reserva en tres pasos</h2>
        <ol className="stagger mt-10 grid gap-5 sm:grid-cols-3">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="card card-hover p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-lg font-bold text-white shadow-md shadow-teal-700/25">
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{p.titulo}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {VENTAJAS.map((v) => (
          <div key={v.titulo} className="group card card-hover p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100 transition-all duration-300 group-hover:scale-110 group-hover:bg-teal-600 group-hover:text-white">
              <Icon d={v.icon} />
            </span>
            <h3 className="mt-4 font-semibold text-slate-900">{v.titulo}</h3>
            <p className="mt-1.5 text-sm text-slate-600">{v.texto}</p>
          </div>
        ))}
      </section>

      <section className="card relative overflow-hidden p-8 sm:p-10">
        <div aria-hidden className="pointer-events-none absolute -right-16 -bottom-16 h-56 w-56 rounded-full bg-teal-100/60 blur-2xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Para clínicas y profesionales</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">¿Tienes una clínica o atiendes pacientes?</h2>
            <p className="mt-2 text-slate-600">
              Cada clínica administra a sus médicos y especialidades, y cada médico publica y gestiona su agenda desde el
              Panel. Si tu clínica ya te registró, crea tu cuenta con ese mismo correo.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/registro" className="btn btn-primary">
              Crear cuenta
            </Link>
            <Link href="/clinicas" className="btn btn-secondary">
              Ver clínicas
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
