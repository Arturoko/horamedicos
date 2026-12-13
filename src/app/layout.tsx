import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import Link from "next/link";
import { UserNav } from "@/components/user-nav";
import { Logo } from "@/components/logo";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Hora Médico",
  description: "Reserva tu hora médica en línea, sin llamadas ni filas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" aria-label="Hora Médico, inicio">
              <Logo />
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <Link href="/clinicas" className="hover:text-teal-700">
                Clínicas
              </Link>
              <Link href="/profesionales" className="hover:text-teal-700">
                Profesionales
              </Link>
              <Suspense fallback={<span className="text-slate-400">…</span>}>
                <UserNav />
              </Suspense>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
          Hora Médico · horamedicos.cl
        </footer>
      </body>
    </html>
  );
}
