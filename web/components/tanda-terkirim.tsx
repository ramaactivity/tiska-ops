"use client";

import { CircleCheck, LoaderCircle, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { toast } from "sonner";

import { ubahStatusPenawaran } from "@/app/(aplikasi)/penawaran/actions";
import { tandaiInvoiceTerkirim } from "@/app/(aplikasi)/tagihan/actions";
import { EVENT_DIBAGIKAN, SlotPanelCetak } from "@/components/panel-cetak";
import { Button } from "@/components/ui/button";

/**
 * Panel cetak quotation/invoice (audit Transaksi Q1 & I3, D-255): "Tandai terkirim". Sesudah ditandai, mengubah
 * dokumennya menjadi revisi — customer tidak memegang dua PDF bernomor sama dengan isi berbeda. Habis unduh/kirim
 * PDF muncul toast satu ketukan, karena tombol status di halaman detail sering terlupa.
 */
export function TandaTerkirim({
  jenis,
  id,
  terkirim,
  bisaDitandai,
  revisiBerikut,
}: {
  jenis: "quotation" | "invoice";
  id: string;
  /** Teks keadaan bila sudah terkirim, mis. "Ditandai terkirim Sen, 7 Des 2026". */
  terkirim: string | null;
  bisaDitandai: boolean;
  /** "Revisi 2" / "-R2": label versi berikutnya kalau diubah sesudah terkirim. */
  revisiBerikut: string;
}) {
  const router = useRouter();
  const [menunggu, mulai] = useTransition();
  const sudahDitawari = useRef(false);

  function tandai() {
    mulai(async () => {
      try {
        if (jenis === "invoice") await tandaiInvoiceTerkirim(id);
        else await ubahStatusPenawaran(id, "sent");
        toast.success(`Ditandai terkirim. Perubahan sesudah ini jadi ${revisiBerikut}.`);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Gagal menandai terkirim.");
      }
    });
  }

  useEffect(() => {
    if (terkirim || !bisaDitandai) return;
    const tawarkan = () => {
      if (sudahDitawari.current) return;
      sudahDitawari.current = true;
      toast("Sudah dikirim ke customer?", {
        description: "Tandai terkirim supaya perubahan berikutnya tercatat sebagai revisi.",
        action: { label: "Tandai terkirim", onClick: tandai },
        duration: 12_000,
      });
    };
    window.addEventListener(EVENT_DIBAGIKAN, tawarkan);
    return () => window.removeEventListener(EVENT_DIBAGIKAN, tawarkan);
    // tandai memakai id/jenis yang sama selama halaman ini terbuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terkirim, bisaDitandai]);

  if (!terkirim && !bisaDitandai) return null;

  return (
    <SlotPanelCetak>
      <section className="flex flex-col gap-2 p-5 text-sm">
        {terkirim ? (
          <p className="flex items-start gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-lunas" aria-hidden="true" />
            <span>
              {terkirim}. Kalau diubah lagi, jadi <b className="font-semibold">{revisiBerikut}</b> dan perlu dikirim ulang.
            </span>
          </p>
        ) : (
          <>
            <p className="text-muted-foreground">Sudah dikirim ke customer? Tandai supaya perubahan berikutnya tercatat sebagai revisi.</p>
            <Button variant="outline" size="sm" disabled={menunggu} onClick={tandai} className="self-start">
              {menunggu ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
              Tandai terkirim
            </Button>
          </>
        )}
      </section>
    </SlotPanelCetak>
  );
}
