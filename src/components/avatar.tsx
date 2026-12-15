import Image from "next/image";
import { initials, photoUrl } from "@/lib/photo";

/** Foto del médico o, si no tiene, sus iniciales. */
export function DoctorAvatar({
  name,
  photoPath,
  size = 48,
  className = "",
}: {
  name: string;
  photoPath?: string | null;
  size?: number;
  className?: string;
}) {
  const url = photoUrl(photoPath);
  const box = `relative shrink-0 overflow-hidden rounded-2xl ${className}`;
  if (url) {
    return (
      <span
        className={`${box} bg-slate-100 ring-1 ring-slate-200`}
        style={{ width: size, height: size }}
      >
        <Image
          src={url}
          alt={`Foto de ${name}`}
          fill
          sizes={`${size}px`}
          className="object-cover"
        />
      </span>
    );
  }
  return (
    <span
      className={`${box} flex items-center justify-center bg-gradient-to-br from-teal-400 to-teal-700 font-bold text-white shadow-md shadow-teal-700/20`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
