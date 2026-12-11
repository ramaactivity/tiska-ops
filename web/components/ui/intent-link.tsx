"use client"

import Link from "next/link"
import { type ComponentProps, useState } from "react"

/**
 * <Link> yang baru prefetch saat ada niat (kursor mendekat / jari menyentuh /
 * fokus keyboard), bukan begitu terlihat di layar. Prefetch bawaan menembak
 * semua link yang terlihat (sidebar, baris tabel, kartu) begitu halaman dibuka,
 * dan tiap request dihitung sebagai pemanggilan fungsi Vercel — kuota Hobby
 * (audit 12 Des 2026, resep yang sama dengan tetra-ops DR-101).
 * Pola resmi Next: prefetching.md "Hover-triggered prefetch".
 * Link baru WAJIB impor dari sini, bukan dari "next/link".
 */
export default function IntentLink({
  onMouseEnter,
  onTouchStart,
  onFocus,
  prefetch,
  ...props
}: ComponentProps<typeof Link>) {
  const [niat, setNiat] = useState(false)
  return (
    <Link
      {...props}
      prefetch={niat ? (prefetch ?? null) : false}
      onMouseEnter={(e) => {
        setNiat(true)
        onMouseEnter?.(e)
      }}
      onTouchStart={(e) => {
        setNiat(true)
        onTouchStart?.(e)
      }}
      onFocus={(e) => {
        setNiat(true)
        onFocus?.(e)
      }}
    />
  )
}
