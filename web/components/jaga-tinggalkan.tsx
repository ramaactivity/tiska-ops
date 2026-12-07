"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Menjaga isian yang belum disimpan (audit Transaksi Q2). Selama `berubah`:
 * menutup/memuat ulang tab memunculkan peringatan bawaan browser (satu-satunya
 * yang diizinkan browser), dan klik tautan di dalam aplikasi — menu kiri,
 * tombol Batal — ditahan dengan dialog. Tautan tab baru / Ctrl-klik dibiarkan.
 */
export function JagaTinggalkan({ berubah }: { berubah: boolean }) {
  const router = useRouter();
  const [tujuan, setTujuan] = useState<string | null>(null);

  useEffect(() => {
    if (!berubah) return;
    const tahanTutup = (e: BeforeUnloadEvent) => e.preventDefault();
    const tahanKlik = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      e.preventDefault();
      e.stopPropagation();
      setTujuan(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", tahanTutup);
    document.addEventListener("click", tahanKlik, true);
    return () => {
      window.removeEventListener("beforeunload", tahanTutup);
      document.removeEventListener("click", tahanKlik, true);
    };
  }, [berubah]);

  return (
    <Dialog open={tujuan !== null} onOpenChange={(b) => !b && setTujuan(null)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tinggalkan halaman ini?</DialogTitle>
          <DialogDescription>Ada isian yang belum disimpan. Kalau pindah sekarang, isian itu hilang.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => tujuan && router.push(tujuan)}>
            Tinggalkan
          </Button>
          <Button type="button" onClick={() => setTujuan(null)}>
            Tetap di sini
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
