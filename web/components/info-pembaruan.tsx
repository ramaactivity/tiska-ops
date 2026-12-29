"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { adaIsian, izinkanMuatUlang } from "@/components/jaga-tinggalkan";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Versi yang sedang berjalan di browser ini — ditanam saat build (next.config.ts). */
const VERSI = process.env.VERSI_APLIKASI ?? "lokal";
const ID_TOAST = "pembaruan-aplikasi";
const PERIKSA_TIAP = 3 * 60_000;
const INGATKAN_LAGI = 15 * 60_000;
export const PERLU_DIPERBARUI = "tiska:perlu-diperbarui";

const KATA = {
  biasa: { judul: "Perbarui Tiska Ops?", isi: "Halaman ini akan dimuat ulang. Pastikan semua yang Anda isi sudah disimpan." },
  isian: {
    judul: "Masih ada isian yang belum disimpan",
    isi: "Sebaiknya simpan dulu. Kalau tetap diperbarui sekarang, isian ini ditampilkan lagi dari draft setelah halaman dimuat ulang.",
  },
  wajib: {
    judul: "Perbarui dulu supaya bisa menyimpan",
    isi: "Isian Anda aman sebagai draft dan ditampilkan lagi setelah halaman dimuat ulang.",
  },
};

/**
 * Pembaruan aplikasi tidak pernah memuat ulang halaman sendiri (D-287, Rama 29 Des 2026): diberitahukan, diingatkan tiap
 * 15 menit, dan baru dijalankan setelah pengguna menyetujui. Menyimpan dokumen juga memperbarui: Next membuka halaman
 * hasil simpan dari versi baru.
 */
export function InfoPembaruan() {
  const [buka, setBuka] = useState(false);
  /** wajib = simpan ditolak karena halaman ini versi lama; isian = ada yang belum disimpan. */
  const [keadaan, setKeadaan] = useState<"biasa" | "isian" | "wajib">("biasa");

  useEffect(() => {
    let tundaSampai = 0;
    const tanya = (e?: { type: string }) => {
      toast.dismiss(ID_TOAST);
      tundaSampai = Date.now() + INGATKAN_LAGI;
      setKeadaan(e?.type === PERLU_DIPERBARUI ? "wajib" : adaIsian() ? "isian" : "biasa");
      setBuka(true);
    };
    const periksa = async () => {
      if (document.visibilityState !== "visible" || Date.now() < tundaSampai) return;
      // Luring / server sibuk: dicoba lagi di putaran berikutnya, tidak mengganggu yang sedang bekerja.
      const v = await fetch("/api/versi", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<{ versi?: string }>) : null))
        .catch(() => null);
      if (!v?.versi || v.versi === VERSI) return;
      toast.info("Ada pembaruan Tiska Ops", {
        id: ID_TOAST,
        description: "Simpan dulu kerjaan Anda, lalu perbarui.",
        duration: Infinity,
        // Di atas, bukan di pojok bawah: di HP pojok bawah menutupi tombol Simpan.
        position: "top-center",
        classNames: { actionButton: "h-11! px-4! text-sm! bg-primary! text-primary-foreground!", cancelButton: "h-11! px-3! text-sm!" },
        action: { label: "Perbarui", onClick: tanya },
        cancel: { label: "Nanti", onClick: () => (tundaSampai = Date.now() + INGATKAN_LAGI) },
      });
    };
    void periksa();
    const jam = setInterval(periksa, PERIKSA_TIAP);
    document.addEventListener("visibilitychange", periksa);
    window.addEventListener(PERLU_DIPERBARUI, tanya);
    return () => {
      clearInterval(jam);
      document.removeEventListener("visibilitychange", periksa);
      window.removeEventListener(PERLU_DIPERBARUI, tanya);
    };
  }, []);

  return (
    <Dialog open={buka} onOpenChange={setBuka}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{KATA[keadaan].judul}</DialogTitle>
          <DialogDescription>
            {KATA[keadaan].isi}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant={keadaan === "isian" ? "ghost" : "default"}
            onClick={() => {
              izinkanMuatUlang();
              location.reload();
            }}
          >
            Perbarui sekarang
          </Button>
          <Button type="button" variant={keadaan === "isian" ? "default" : "ghost"} onClick={() => setBuka(false)}>
            {keadaan === "wajib" ? "Nanti" : "Simpan dulu"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
