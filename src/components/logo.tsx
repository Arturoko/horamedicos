type LogoMarkProps = { className?: string };

/** Marca de Hora Médico: una cruz médica con un reloj al centro. */
export function LogoMark({ className = "h-8 w-8" }: LogoMarkProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="hm-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#hm-logo-bg)" />
      <path
        d="M25 12h14a2 2 0 0 1 2 2v11h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H41v11a2 2 0 0 1-2 2H25a2 2 0 0 1-2-2V39H12a2 2 0 0 1-2-2V27a2 2 0 0 1 2-2h11V14a2 2 0 0 1 2-2z"
        fill="#fff"
      />
      <circle cx="32" cy="32" r="9" fill="#0f766e" />
      <path
        d="M32 26.5V32l3.8 2.6"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Logo completo: marca y nombre. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className="h-8 w-8 shrink-0" />
      <span className="text-lg font-semibold tracking-tight text-slate-900">
        Hora <span className="text-teal-700">Médico</span>
      </span>
    </span>
  );
}
