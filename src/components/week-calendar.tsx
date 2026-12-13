import Link from "next/link";
import { addDays, dayHeader, weekDays, weekLabel } from "@/lib/calendar";

/** Encabezado con la semana y botones para moverse entre semanas (?semana=AAAA-MM-DD). */
export function WeekNav({
  start,
  basePath,
  today,
  min,
}: {
  start: string;
  basePath: string;
  today: string;
  /** No permite ir a semanas anteriores a esta. */
  min?: string;
}) {
  const prev = addDays(start, -7);
  const canPrev = !min || prev >= min;
  const link = "rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="font-medium text-slate-800">Semana del {weekLabel(start)}</p>
      <div className="flex gap-2">
        {canPrev ? (
          <Link href={`${basePath}?semana=${prev}`} className={link} scroll={false} aria-label="Semana anterior">
            ←
          </Link>
        ) : (
          <span className={`${link} cursor-not-allowed opacity-40`} aria-hidden>
            ←
          </span>
        )}
        <Link href={`${basePath}?semana=${today}`} className={link} scroll={false}>
          Hoy
        </Link>
        <Link href={`${basePath}?semana=${addDays(start, 7)}`} className={link} scroll={false} aria-label="Semana siguiente">
          →
        </Link>
      </div>
    </div>
  );
}

/** Vista de semana: siete columnas (lunes a domingo) con lo que entregue `cells`. */
export function WeekGrid({
  start,
  today,
  cells,
  empty = "—",
}: {
  start: string;
  today: string;
  cells: Map<string, React.ReactNode[]>;
  empty?: React.ReactNode;
}) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-[700px] grid-cols-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {weekDays(start).map((day) => {
          const h = dayHeader(day);
          const past = day < today;
          const items = cells.get(day) ?? [];
          return (
            <div key={day} className={`border-r border-slate-200 last:border-r-0 ${past ? "bg-slate-50" : ""}`}>
              <div
                className={`border-b border-slate-200 px-2 py-2 text-center ${day === today ? "bg-teal-50" : ""}`}
              >
                <p className={`text-xs uppercase ${day === today ? "font-semibold text-teal-700" : "text-slate-500"}`}>
                  {h.weekday}
                </p>
                <p className={`text-sm font-semibold ${past ? "text-slate-400" : "text-slate-800"}`}>{h.date}</p>
              </div>
              <div className="flex min-h-28 flex-col gap-1.5 p-1.5">
                {items.length ? items : <p className="pt-3 text-center text-xs text-slate-300">{empty}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
