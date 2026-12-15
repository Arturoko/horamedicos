export type PublicReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  author: string;
};

/** Estrellas de 1 a 5, solo para mostrar. */
export function Stars({ value, className = "" }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className={`inline-flex text-amber-500 ${className}`} aria-label={`${value.toFixed(1)} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden className={n <= full ? "" : "text-slate-300"}>
          ★
        </span>
      ))}
    </span>
  );
}

export function ratingSummary(reviews: { rating: number }[]) {
  if (!reviews.length) return null;
  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  return { avg, count: reviews.length };
}

/** Selector de nota de 1 a 5 con estrellas, sin JavaScript. */
export function StarInput({ name = "rating", defaultValue }: { name?: string; defaultValue?: number }) {
  return (
    <fieldset className="star-input flex flex-row-reverse justify-end gap-1">
      <legend className="sr-only">Nota de 1 a 5</legend>
      {[5, 4, 3, 2, 1].map((n) => (
        <label key={n} className="cursor-pointer text-2xl leading-none text-slate-300 transition-colors" title={`${n} de 5`}>
          <input
            type="radio"
            name={name}
            value={n}
            required
            defaultChecked={defaultValue === n}
            className="sr-only"
          />
          <span aria-hidden>★</span>
          <span className="sr-only">{n} de 5</span>
        </label>
      ))}
    </fieldset>
  );
}
