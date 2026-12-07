"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Momen selesai sesudah menyimpan (audit Transaksi P5; docs/27 #3): halaman
 * tujuan dibuka dengan `?tersimpan=1` atau `?sudah_ada=1`; komponen ini
 * menampilkan pesannya sekali + satu langkah berikutnya, lalu membersihkan
 * alamat supaya muat ulang tidak memunculkannya lagi.
 */
export function ToastTersimpan({
  tampil,
  pesan,
  keterangan,
  aksi,
}: {
  tampil: boolean;
  pesan: string;
  keterangan?: string;
  aksi?: { label: string; href: string; tabBaru?: boolean };
}) {
  const router = useRouter();
  const jalur = usePathname();

  useEffect(() => {
    if (!tampil) return;
    toast.success(pesan, {
      description: keterangan,
      duration: 8000,
      action: aksi
        ? {
            label: aksi.label,
            onClick: () => (aksi.tabBaru ? window.open(aksi.href, "_blank", "noopener") : router.push(aksi.href)),
          }
        : undefined,
    });
    router.replace(jalur, { scroll: false });
    // Sekali per kedatangan; pesan & aksi berasal dari server untuk kedatangan itu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tampil]);

  return null;
}
