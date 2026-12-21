"use client";

import { useEffect, useRef } from "react";

/**
 * Sesudah tanggal diketuk, bawa rincian hari itu ke layar bila masih di luar pandangan — tanpa ini ketukan terasa
 * tidak berbuat apa-apa (HP: sel hanya berisi titik; laptop: rincian ada di bawah kalender). Digulir seperlunya
 * ("nearest"), jadi kalender di atasnya sebisa mungkin tetap terlihat. Muat ulang halaman tidak ikut menggulir.
 */
export function GulirRincian({ hari, target }: { hari: string | null; target: string }) {
  const awal = useRef(hari);
  useEffect(() => {
    if (!hari || hari === awal.current) return;
    awal.current = hari;
    const el = document.getElementById(target);
    if (!el || el.getBoundingClientRect().top < window.innerHeight - 160) return;
    const halus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: halus ? "smooth" : "auto", block: "nearest" });
  }, [hari, target]);
  return null;
}
