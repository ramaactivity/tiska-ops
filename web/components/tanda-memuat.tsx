"use client";

import { useLinkStatus } from "next/link";

import { cn } from "@/lib/utils";

/**
 * Taruh di DALAM <Link>: selama halaman tujuan dimuat, area link berdenyut lembut satu warna — ketukan langsung
 * terasa (kalender tanpa ini terasa "diam" sampai server selesai, keluhan Rama 21 Des 2026).
 */
export function TandaMemuat({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0 rounded-[inherit] transition-colors duration-300", pending && "animate-pulse bg-primary/[0.12]", className)} />;
}
