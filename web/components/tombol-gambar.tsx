"use client";

import { ImageDown, LoaderCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { KirimWa } from "@/components/kirim-wa";
import { EVENT_DIBAGIKAN } from "@/components/panel-cetak";
import { buatPdf } from "@/components/tombol-pdf";
import { Button } from "@/components/ui/button";

/** Dokumen untuk klien (quotation, invoice, nota lunas, kwitansi) dikirim sebagai PDF; lembar dapur, DO, surat jalan, BAST tetap gambar (D-203). */
const DOKUMEN_KLIEN = /^\/((tagihan|penawaran)\/\d+\/cetak|tagihan\/\d+\/nota-lunas|pembayaran\/\d+\/kwitansi)$/;

/**
 * Unduh dokumen cetak sebagai gambar (PNG/JPG) — untuk dikirim cepat ke grup
 * WA dapur/tim tanpa membuka PDF. Quotation, invoice & kwitansi dikirim ke WA sebagai PDF (D-203). Yang difoto .lembar-cetak, selalu selebar
 * A4 supaya hasil dari HP sama dengan dari laptop (D-112). "Kirim ke WA": lihat components/kirim-wa (D-206).
 */
export function TombolGambar() {
  const [sedang, setSedang] = useState<"" | "png" | "jpg">("");
  const pdfKlien = DOKUMEN_KLIEN.test(usePathname());
  // Dokumen klien dikirim sebagai PDF (D-203) — JPG/PNG hanya mengundang salah kirim (audit Q7).
  if (pdfKlien) return null;

  async function unduhGambar(jenis: "png" | "jpg") {
    setSedang(jenis);
    try {
      const { data, nama } = await gambarLembar(jenis);
      const a = document.createElement("a");
      a.href = data;
      a.download = nama;
      a.click();
    } catch {
      toast.error("Gambar gagal dibuat. Coba lagi, atau pakai Cetak → PDF.");
    } finally {
      setSedang("");
    }
  }

  return (
    <>
      {(["jpg", "png"] as const).map((j) => (
        <Button key={j} size="sm" variant="outline" disabled={Boolean(sedang)} onClick={() => unduhGambar(j)}>
          {sedang === j ? <LoaderCircle className="size-4 animate-spin" /> : <ImageDown className="size-4" />}
          {j.toUpperCase()}
        </Button>
      ))}
    </>
  );
}

/**
 * "Kirim ke WA" = tombol utama panel cetak (audit Q7, Fitts): dokumen klien sebagai PDF, lembar tim sebagai JPG.
 * Dulu tombol kecil di bawah "Unduh PDF" yang besar & berwarna.
 */
export function TombolKirimWa() {
  const pdfKlien = DOKUMEN_KLIEN.test(usePathname());
  // Pusat Pesan Grup (docs/28) memuat lembar dapur di iframe tersembunyi lalu memotretnya lewat pintu ini.
  useEffect(() => {
    (window as Window & { tiskaGambarLembar?: typeof gambarLembar }).tiskaGambarLembar = gambarLembar;
  }, []);
  return (
    <KirimWa
      utama
      label={pdfKlien ? "Kirim PDF ke WA" : "Kirim ke WA"}
      className="h-12 w-full justify-start gap-2.5 rounded-[12px] text-base"
      siapkan={async () => {
        if (pdfKlien) {
          const { berkas, nama } = await buatPdf();
          // Panel "Tandai terkirim" (components/tanda-terkirim) menawarkan satu ketukan.
          window.dispatchEvent(new Event(EVENT_DIBAGIKAN));
          return new File([berkas], nama, { type: "application/pdf" });
        }
        const { data, nama } = await gambarLembar("jpg");
        return new File([await (await fetch(data)).blob()], nama, { type: "image/jpeg" });
      }}
    />
  );
}

/** .lembar-cetak sebagai gambar, selalu selebar A4 (D-112); kotak bantu khusus layar tidak ikut. */
async function gambarLembar(jenis: "png" | "jpg"): Promise<{ data: string; nama: string }> {
  const lembar = document.querySelector<HTMLElement>(".lembar-cetak");
  if (!lembar) throw new Error("Lembar dokumen tidak ditemukan.");
  const lebarAsli = lembar.style.width;
  lembar.style.width = "210mm";
  try {
    const { toJpeg, toPng } = await import("html-to-image");
    // iPhone (Safari) menolak kanvas di atas ±16,7 juta piksel → gambar putih. Lembar sangat panjang (laporan, invoice
    // ratusan baris) diturunkan resolusinya secukupnya; tetap 2× selama muat. offsetWidth/Height = ukuran tanpa zoom.
    const pixelRatio = Math.min(2, Math.sqrt(16_000_000 / Math.max(1, lembar.offsetWidth * lembar.offsetHeight)));
    const opsi = {
      pixelRatio,
      backgroundColor: "#ffffff",
      cacheBust: true,
      filter: (n: Node) => !(n instanceof HTMLElement && "hanyaLayar" in n.dataset),
      // Saat pratinjau halaman asli aktif (D-205) lembar ini dipindah ke luar layar (left: -10000px). html-to-image
      // menyalin posisi itu ke salinannya → isinya tergambar di luar bingkai → gambar putih kosong (laporan Mbak
      // Rakhma 19 Nov, HP Android; terulang juga di iPhone & laptop). Salinan dikembalikan ke posisi normal.
      // Ukuran tulisan (zoom) hanya untuk memuatkan halaman PDF/cetak; gambar satu lembar panjang selalu ukuran penuh —
      // zoom di salinan membuat isinya mengecil di pojok dengan sisa putih (Chrome) atau pita abu (Safari). Bayangan &
      // sudut kartu layar juga tidak ikut tergambar.
      style: { position: "static", left: "0", top: "0", margin: "0", zoom: "1", boxShadow: "none", borderRadius: "0" },
    };
    const data = jenis === "png" ? await toPng(lembar, opsi) : await toJpeg(lembar, { ...opsi, quality: 0.92 });
    return { data, nama: `${document.title.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-")}.${jenis}` };
  } finally {
    lembar.style.width = lebarAsli;
  }
}
