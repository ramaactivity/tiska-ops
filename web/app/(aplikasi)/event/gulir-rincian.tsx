"use client";

import { useEffect, useRef } from "react";

/**
 * HP: sesudah tanggal diketuk, gulir ke rincian hari itu — di layar sempit sel kalender hanya berisi titik,
 * jadi tanpa ini ketukan terasa tidak berbuat apa-apa. Layar lebar tidak digulir (nama acara sudah tampil di sel).
 */
export function GulirRincian({ hari, target }: { hari: string | null; target: string }) {
  const awal = useRef(hari);
  useEffect(() => {
    if (!hari || hari === awal.current) return;
    awal.current = hari;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const halus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(target)?.scrollIntoView({ behavior: halus ? "smooth" : "auto", block: "start" });
  }, [hari, target]);
  return null;
}
