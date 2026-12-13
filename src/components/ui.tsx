import type { ComponentProps } from "react";

export const inputClass = "input mt-1.5";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {children}
    </label>
  );
}

export function Button({ className = "", ...props }: ComponentProps<"button">) {
  return <button {...props} className={`btn btn-primary ${className}`} />;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`card p-6 animate-fade-up ${className}`}>{children}</div>;
}

export function Notice({ tone, children }: { tone: "error" | "ok"; children: React.ReactNode }) {
  const color =
    tone === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-teal-200 bg-teal-50 text-teal-800";
  return <p className={`animate-fade-up rounded-xl border px-4 py-2.5 text-sm ${color}`}>{children}</p>;
}
