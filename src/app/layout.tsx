import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import Link from "next/link";
import { UserNav } from "@/components/user-nav";
import { Logo, LogoMark } from "@/components/logo";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "HoraMédicos",
  description: "Reserva tu hora médica en línea, sin llamadas ni filas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/75 backdrop-blur-xl supports-[backdrop-filter]:bg-white/60">
          <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
            <Link href="/" aria-label="HoraMédicos, inicio" className="transition-transform duration-300 hover:scale-[1.03]">
              <Logo />
            </Link>
            <div className="flex items-center gap-1 text-sm sm:gap-2">
              <div className="hidden items-center gap-1 sm:flex">
                <Link href="/clinicas" className="nav-link">
                  Clínicas
                </Link>
                <Link href="/profesionales" className="nav-link">
                  Profesionales
                </Link>
              </div>
              <Suspense fallback={<span className="text-slate-400">…</span>}>
                <UserNav />
              </Suspense>
            </div>
          </nav>
          <div className="flex gap-1 border-t border-slate-100 px-2 py-1.5 text-sm sm:hidden">
            <Link href="/clinicas" className="nav-link">
              Clínicas
            </Link>
            <Link href="/profesionales" className="nav-link">
              Profesionales
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">{children}</main>
        <footer className="mt-12 border-t border-slate-200/70 bg-white/60">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row">
            <div className="flex items-center gap-3">
              <LogoMark className="h-7 w-7" />
              <span>Reserva tu hora médica en línea.</span>
            </div>
            <div className="flex gap-4">
              <Link href="/clinicas" className="transition-colors hover:text-teal-700">
                Clínicas
              </Link>
              <Link href="/profesionales" className="transition-colors hover:text-teal-700">
                Profesionales
              </Link>
              <Link href="/terminos" className="transition-colors hover:text-teal-700">
                Términos
              </Link>
              <span className="text-slate-400">horamedicos.cl</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
