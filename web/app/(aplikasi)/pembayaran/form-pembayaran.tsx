"use client";

import { Decimal } from "decimal.js";
import { FileCheck2, ImageUp, LoaderCircle, X } from "lucide-react";
import { denganDraf, useDraf, useIsian } from "@/components/draf-form";
import Link from "@/components/ui/intent-link";
import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Th } from "@/components/halaman";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { IsianRupiah } from "@/components/isian-rupiah";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { labelTanggal } from "@/lib/kalender";
import { labelPelanggan } from "@/lib/kontak";
import { PilihCari } from "@/components/pilih-cari";
import { PilihanChip } from "@/components/pilihan-chip";
import { jenisBayar, LABEL_JENIS_BAYAR } from "@/lib/hitung/riwayat-bayar";
import { d, rupiah, uraikanRupiah } from "@/lib/uang";

import { mintaUnggahBuktiBayar, tagihanBelumLunas } from "./actions";
import { type KeadaanPembayaran, simpanPembayaran } from "./simpan";
import { PilihTanggal } from "@/components/pilih-tanggal";

export type PilihanPelanggan = {
  id: string;
  nama: string;
  kode: string;
  pic: string | null;
  /** "2 invoice · sisa Rp…" untuk customer berpiutang (audit P9). */
  sub?: string;
};

export type BarisTagihan = {
  id: string;
  nomor: string;
  jatuhTempo: string;
  total: string;
  dibayar: string;
  sisa: string;
  status: string;
  /** Harga makanan + service charge — dasar perhitungan PPh 23. */
  dasarPph: string;
  /** Penandatangan invoice — bawaan penandatangan kwitansi (D-129). */
  ttd: string | null;
  /** Banyaknya payment lain yang sudah menutup invoice ini — untuk "Ini pembayaran ke-n · DP/Cicilan/Pelunasan". */
  kaliBayar?: number;
};

const METODE = [
  { nilai: "transfer", label: "Transfer bank" },
  { nilai: "cash", label: "Tunai" },
  { nilai: "giro", label: "Giro" },
  { nilai: "lainnya", label: "Lainnya" },
];

const keadaanAwal: KeadaanPembayaran = {};

function FormPembayaranIsi({
  id: idPembayaran,
  pelanggan,
  pelangganAwal,
  tagihanAwal,
  tandaiAwal,
  tanggalAwal,
  isiAwal,
  penandatangan,
  rekening = [],
}: {
  /** Rekening perusahaan untuk pilihan Bank/kas (audit P3), mis. "BCA 1234567890". */
  rekening?: string[];
  /** Penandatangan aktif untuk kwitansi (D-129). */
  penandatangan: { id: string; nama: string }[];
  /** Diisi saat MENGUBAH pembayaran yang sudah ada. */
  id?: string;
  pelanggan: PilihanPelanggan[];
  pelangganAwal: string;
  tagihanAwal: BarisTagihan[];
  /** Id tagihan yang langsung dicentang, saat datang dari halaman tagihan. */
  tandaiAwal?: string;
  tanggalAwal: string;
  /** Isian pembayaran yang sedang diubah. */
  isiAwal?: {
    pph23: string;
    buktiPph: string;
    metode: string;
    bankCash: string;
    catatan: string;
    /** "Untuk pembayaran" di kwitansi; kosong = otomatis. */
    untuk: string;
    totalDiterima: string;
    alokasi: Record<string, string>;
    /** Jalur bukti transfer yang sudah tersimpan (D-071). */
    buktiTransfer: string;
    /** Penandatangan kwitansi yang tersimpan; kosong = ikut invoice. */
    ttd: string;
  };
}) {
  const draf = useDraf();
  const [keadaan, kirim, sedangKirim] = useActionState(draf.aksi(simpanPembayaran), keadaanAwal);
  // Pesan gagal tampil di puncak form, jauh dari tombol Simpan di bilah bawah:
  // ikut dimunculkan sebagai toast supaya terlihat (audit P7).
  useEffect(() => {
    const pesan = keadaan.pesan ?? keadaan.galat?.alokasi;
    if (pesan) toast.error(pesan);
  }, [keadaan]);
  const [memuat, mulaiMuat] = useTransition();

  const [idPelanggan, setIdPelanggan] = useIsian("idPelanggan", pelangganAwal);
  const [tagihan, setTagihan] = useState<BarisTagihan[]>(tagihanAwal);
  const [tanggal, setTanggal] = useIsian("tanggal", tanggalAwal);
  const [pph23, setPph23] = useIsian("pph23", isiAwal?.pph23 ?? "");
  const [buktiPph, setBuktiPph] = useIsian("buktiPph", isiAwal?.buktiPph ?? "");
  const [metode, setMetode] = useIsian("metode", isiAwal?.metode ?? "transfer");
  const [bankCash, setBankCash] = useIsian("bankCash", isiAwal?.bankCash ?? rekening[0] ?? "");
  // Bank/kas dipilih, bukan diketik (audit P3): satu rekening dulu ditulis dua cara sehingga rekapnya pecah.
  // "Lainnya" membuka kotak ketik untuk rekening/kas yang belum terdaftar.
  const opsiBank = [...rekening, "Kas"];
  const [bankLain, setBankLain] = useIsian("bankLain", () => bankCash !== "" && !opsiBank.includes(bankCash));
  function gantiMetode(m: string) {
    setMetode(m);
    if (bankLain) return;
    if (m === "cash") setBankCash("Kas");
    else if (bankCash === "Kas" || bankCash === "") setBankCash(m === "transfer" ? (rekening[0] ?? "") : "");
  }
  const [catatan, setCatatan] = useIsian("catatan", isiAwal?.catatan ?? "");
  const [untuk, setUntuk] = useIsian("untuk", isiAwal?.untuk ?? "");
  const [buktiTransfer, setBuktiTransfer] = useIsian("buktiTransfer", isiAwal?.buktiTransfer ?? "");
  // Kosong = belum dipilih sendiri → ikut penandatangan invoice yang dibayar (D-129).
  const [ttdDipilih, setTtdDipilih] = useIsian("ttdDipilih", isiAwal?.ttd ?? "");
  const [namaBukti, setNamaBukti] = useIsian("namaBukti", isiAwal?.buktiTransfer ? "Bukti tersimpan" : "");
  const [mengunggah, setMengunggah] = useState(false);
  const masukanBukti = useRef<HTMLInputElement>(null);

  // Diunggah begitu dipilih — saat Simpan ditekan berkasnya sudah di penyimpanan.
  async function unggahBukti(berkas: File) {
    if (berkas.size > 10 * 1024 * 1024) return toast.error("Berkas lebih dari 10 MB.");
    setMengunggah(true);
    try {
      const t = await mintaUnggahBuktiBayar(berkas.type);
      const r = await fetch(t.url, { method: "PUT", headers: { "content-type": berkas.type }, body: berkas });
      if (!r.ok) throw new Error(`Unggah gagal (${r.status}).`);
      setBuktiTransfer(t.jalur);
      setNamaBukti(berkas.name);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unggah gagal.");
    } finally {
      setMengunggah(false);
      if (masukanBukti.current) masukanBukti.current.value = "";
    }
  }
  // Saat datang dari halaman tagihan, tagihan itu langsung tercentang sejumlah
  // sisanya dan uang diterima terisi sama besar — kasus yang paling sering
  // terjadi, jadi tidak perlu diketik ulang.
  const tagihanDitandai = tandaiAwal
    ? tagihanAwal.find((t) => t.id === tandaiAwal)
    : undefined;
  const sisaDitandai = tagihanDitandai
    ? Number(tagihanDitandai.sisa).toLocaleString("id-ID")
    : "";

  const [totalDiterima, setTotalDiterima] = useIsian("totalDiterima", isiAwal?.totalDiterima ?? sisaDitandai);

  const [alokasi, setAlokasi] = useIsian<Record<string, string>>("alokasi", () => {
    if (isiAwal) return isiAwal.alokasi;
    return tagihanDitandai ? { [tagihanDitandai.id]: sisaDitandai } : {};
  });

  const opsiPelanggan = useMemo(() => pelanggan.map((p) => ({ id: p.id, label: labelPelanggan(p), sub: p.sub })), [pelanggan]);
  // Sebelum mengetik: yang masih berpiutang (maks. 8) — payment hampir selalu untuk mereka.
  const opsiBerpiutang = useMemo(() => opsiPelanggan.filter((o) => o.sub).slice(0, 8), [opsiPelanggan]);

  function gantiPelanggan(idBaru: string) {
    setIdPelanggan(idBaru);
    setAlokasi({});
    setTagihan([]);
    if (!idBaru) return;

    mulaiMuat(async () => {
      // Pembayaran yang sedang diubah ikut disebut: alokasinya sendiri harus
      // dikembalikan ke sisa, kalau tidak angkanya terbaca melebihi sisa.
      setTagihan(await tagihanBelumLunas(idBaru, idPembayaran));
    });
  }

  // Draft yang dilanjutkan: sisa tagihan diambil ulang (bisa sudah dibayar orang lain), alokasi ke invoice yang sudah lunas dilepas.
  useEffect(() => {
    if (!draf.dipulihkan || !idPelanggan) return;
    mulaiMuat(async () => {
      try {
        const t = await tagihanBelumLunas(idPelanggan, idPembayaran);
        setTagihan(t);
        setAlokasi((a) => Object.fromEntries(Object.entries(a).filter(([id]) => t.some((x) => x.id === id))));
      } catch (e) {
        toast.error(draf.tangkap(e, "Daftar invoice belum termuat. Pilih ulang customernya."));
      }
    });
    // Sekali saja, saat draft dipasang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const jumlahAlokasi = useMemo(
    () =>
      Object.values(alokasi).reduce((jumlah, nilai) => jumlah.plus(uraikanRupiah(nilai) ?? 0), d(0)),
    [alokasi],
  );

  const diterima = uraikanRupiah(totalDiterima) ?? d(0);
  const dipotong = uraikanRupiah(pph23) ?? d(0);

  // Yang menutup invoice adalah uang yang masuk DITAMBAH yang dipotong:
  // PPh 23 sudah disetorkan customer ke kas negara atas nama perusahaan.
  const menutup = diterima.plus(dipotong);
  const selisih = menutup.minus(jumlahAlokasi);

  /* DP & cicilan (audit P4): dulu mencentang invoice selalu mengisi sisa penuh, lalu begitu uang diterima diganti
     nominal DP alokasinya harus diketik ulang. Sekarang: satu invoice tercentang → alokasinya mengikuti uang
     diterima + PPh (maks. sisanya); "Samakan" membagi uang ke invoice tercentang dari yang paling awal. */
  const teksRp = (n: Decimal) => (n.gt(0) ? n.toNumber().toLocaleString("id-ID") : "");
  function bagiRata(ditandai: Record<string, string>, uang: Decimal): Record<string, string> {
    let sisaUang = uang;
    const baru: Record<string, string> = {};
    for (const t of tagihan) {
      if (!(t.id in ditandai)) continue;
      const v = Decimal.min(d(t.sisa), Decimal.max(sisaUang, 0));
      baru[t.id] = teksRp(v);
      sisaUang = sisaUang.minus(v);
    }
    return baru;
  }
  function ikutUang(diterimaBaru: Decimal, pphBaru: Decimal) {
    if (Object.keys(alokasi).length === 1) setAlokasi(bagiRata(alokasi, diterimaBaru.plus(pphBaru)));
  }
  function ubahDiterima(teks: string) {
    setTotalDiterima(teks);
    ikutUang(uraikanRupiah(teks) ?? d(0), dipotong);
  }
  function ubahPph(teks: string) {
    setPph23(teks);
    ikutUang(diterima, uraikanRupiah(teks) ?? d(0));
  }
  function centang(t: BarisTagihan, v: boolean) {
    const baru = { ...alokasi };
    if (!v) {
      delete baru[t.id];
      setAlokasi(baru);
      return;
    }
    const lain = Object.keys(baru).length;
    if (lain === 0 && menutup.gt(0)) {
      // Uang sudah diketik (mis. DP): alokasinya = uang itu, bukan sisa penuh.
      setAlokasi({ [t.id]: teksRp(Decimal.min(d(t.sisa), menutup)) });
      return;
    }
    baru[t.id] = Number(t.sisa).toLocaleString("id-ID");
    setAlokasi(baru);
    // Belum ada uang diketik: anggap dibayar penuh, uang diterima ikut terisi.
    if (lain === 0 && diterima.lte(0)) setTotalDiterima(teksRp(Decimal.max(d(t.sisa).minus(dipotong), 0)));
  }

  /**
   * 2% dari harga makanan dan service charge, sebanding dengan bagian yang
   * dialokasikan. Pada pelunasan penuh ia tepat 2% dari dasarnya.
   */
  const usulanPph = useMemo(
    () =>
      tagihan.reduce((jumlah, t) => {
        const bagian = uraikanRupiah(alokasi[t.id] ?? "") ?? d(0);
        if (bagian.lte(0)) return jumlah;

        const total = d(t.total);
        if (total.lte(0)) return jumlah;

        return jumlah.plus(d(t.dasarPph).times(bagian).dividedBy(total).times(0.02));
      }, d(0)),
    [tagihan, alokasi],
  );

  // Penandatangan invoice pertama yang dialokasikan; tidak aktif lagi → penandatangan aktif pertama.
  const nomorDibayar = tagihan.filter((t) => (uraikanRupiah(alokasi[t.id] ?? "") ?? d(0)).gt(0)).map((t) => t.nomor);
  const ttdInvoice = tagihan.find((t) => t.ttd && (uraikanRupiah(alokasi[t.id] ?? "") ?? d(0)).gt(0))?.ttd ?? null;
  const ttd = ttdDipilih || (ttdInvoice && penandatangan.some((p) => p.id === ttdInvoice) ? ttdInvoice : (penandatangan[0]?.id ?? ""));

  const muatan = JSON.stringify({
    id: idPembayaran ?? null,
    customer_id: idPelanggan,
    payment_date: tanggal,
    payment_method: metode,
    bank_cash: bankCash,
    notes: catatan,
    receipt_for: untuk,
    total_amount: totalDiterima,
    pph23_amount: pph23,
    pph23_bukti: buktiPph,
    transfer_proof: buktiTransfer,
    signatory_id: ttd || null,
    alokasi: Object.entries(alokasi)
      .filter(([, nilai]) => (uraikanRupiah(nilai) ?? d(0)).gt(0))
      .map(([invoice_id, jumlah]) => ({ invoice_id, jumlah })),
  });

  return (
    <form action={kirim} className="flex flex-col gap-8 pb-28">
      <input type="hidden" name="muatan" value={muatan} />

      {keadaan.pesan ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/25 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
        >
          {keadaan.pesan}
        </p>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="eyebrow">Setoran masuk</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Bidang label="Customer" nama="customer_id" galat={keadaan.galat?.customer_id} wajib>
            <PilihCari
              id="customer_id"
              nilai={opsiPelanggan.find((o) => o.id === idPelanggan)}
              pilihan={opsiPelanggan}
              onPilih={(o) => gantiPelanggan(o.id)}
              saatKosong={opsiBerpiutang}
              placeholder="Ketik nama atau kode customer…"
            />
          </Bidang>

          <Bidang label="Tanggal terima" nama="payment_date" wajib>
            <PilihTanggal id="payment_date" value={tanggal} onChange={setTanggal} bisaHapus={false} />
          </Bidang>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Bidang label="Cara bayar" nama="payment_method" wajib>
            <PilihanChip pilihan={METODE} nilai={metode} onPilih={gantiMetode} label="Cara bayar" kecil />
          </Bidang>

          <Bidang label="Bank / kas" nama="bank_cash">
            <div className="flex flex-col gap-2">
              <PilihanChip
                pilihan={[...opsiBank.map((b) => ({ nilai: b, label: b === "Kas" ? "Kas tunai" : b })), { nilai: "__lain", label: "Lainnya" }]}
                nilai={bankLain ? "__lain" : bankCash}
                onPilih={(v) => {
                  setBankLain(v === "__lain");
                  setBankCash(v === "__lain" ? "" : v);
                }}
                label="Bank / kas"
                kecil
              />
              {bankLain ? (
                <Input
                  id="bank_cash"
                  value={bankCash}
                  onChange={(e) => setBankCash(e.target.value)}
                  placeholder="Nama bank + nomor rekening"
                  autoFocus={!isiAwal}
                />
              ) : null}
            </div>
          </Bidang>

          <Bidang
            label="Uang diterima"
            nama="total_amount"
            galat={keadaan.galat?.total_amount}
            wajib
          >
            <IsianRupiah id="total_amount" value={totalDiterima} onChange={ubahDiterima} placeholder="0" />
          </Bidang>
        </div>

        <Bidang label="Bukti transfer / foto struk" nama="transfer_proof" galat={keadaan.galat?.transfer_proof}>
          <input
            ref={masukanBukti}
            id="transfer_proof"
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const b = e.target.files?.[0];
              if (b) void unggahBukti(b);
            }}
          />
          {buktiTransfer ? (
            <div className="flex min-h-11 items-center gap-2 rounded-full border border-lunas-garis bg-lunas-halus px-4 text-sm text-lunas">
              <FileCheck2 className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{namaBukti || "Bukti terunggah"}</span>
              <button type="button" onClick={() => masukanBukti.current?.click()} className="shrink-0 font-medium underline-offset-4 hover:underline">
                Ganti
              </button>
              <button
                type="button"
                aria-label="Hapus bukti transfer"
                onClick={() => {
                  setBuktiTransfer("");
                  setNamaBukti("");
                }}
                className="shrink-0 rounded-full p-1 hover:bg-card"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <Button type="button" variant="outline" className="h-11 w-full justify-start rounded-full bg-card sm:w-fit" disabled={mengunggah} onClick={() => masukanBukti.current?.click()}>
              {mengunggah ? <LoaderCircle className="size-4 animate-spin" /> : <ImageUp className="size-4" />}
              {mengunggah ? "Mengunggah…" : "Upload screenshot / foto bukti (opsional)"}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">Gambar (JPG/PNG) atau PDF, maksimal 10 MB. Bisa langsung foto dari HP.</p>
        </Bidang>

      </section>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="eyebrow">Alokasi ke invoice</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Satu setoran boleh menutup beberapa invoice. Jumlah alokasi harus sama persis dengan
            uang yang diterima ditambah PPh 23 yang dipotong.
          </p>
        </div>

        {keadaan.galat?.alokasi ? (
          <p role="alert" className="text-sm text-destructive">
            {keadaan.galat.alokasi}
          </p>
        ) : null}

        <div className="overflow-hidden kartu">
          {memuat ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Memuat invoice…
            </p>
          ) : !idPelanggan ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Pilih customer dulu untuk melihat invoice-nya.
            </p>
          ) : tagihan.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Customer ini tidak punya invoice yang belum lunas.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="w-10 px-4 py-2.5" />
                    <Th>Invoice</Th>
                    <Th className="w-36 text-right">Sisa</Th>
                    <Th className="w-44 text-right">Dialokasikan</Th>
                  </tr>
                </thead>
                <tbody>
                  {tagihan.map((t) => {
                    const dicentang = t.id in alokasi;
                    // Jenis pembayaran ini, rumus yang sama dengan riwayat di invoice & Excel. Saat mengubah payment lama
                    // urutannya bisa berbeda, jadi hanya untuk payment baru.
                    const nominal = uraikanRupiah(alokasi[t.id] ?? "") ?? d(0);
                    const jenis =
                      !idPembayaran && dicentang && nominal.gt(0) && t.kaliBayar !== undefined
                        ? jenisBayar({ ke: t.kaliBayar + 1, sebelumnya: d(t.dibayar), nominal, total: d(t.total) })
                        : null;
                    return (
                      <tr key={t.id} className="border-b last:border-0">
                        <td className="px-4 py-3">
                          <Checkbox
                            checked={dicentang}
                            aria-label={`Alokasikan ke ${t.nomor}`}
                            onCheckedChange={(v) => centang(t, v === true)}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <span className="nomor-dokumen">{t.nomor}</span>
                          <span className="block text-xs text-muted-foreground">
                            jatuh tempo {labelTanggal(t.jatuhTempo)}
                            {t.status === "overdue" ? " · lewat tempo" : ""}
                          </span>
                          {jenis ? (
                            <span className="mt-0.5 block text-xs font-medium text-primary">
                              Ini pembayaran ke-{t.kaliBayar! + 1} · {LABEL_JENIS_BAYAR[jenis]}
                            </span>
                          ) : null}
                        </td>
                        <td className="angka px-4 py-3 text-right tabular-nums text-muted-foreground">
                          {rupiah(t.sisa)}
                        </td>
                        <td className="px-4 py-3">
                          <IsianRupiah
                            disabled={!dicentang}
                            value={alokasi[t.id] ?? ""}
                            onChange={(teks) => setAlokasi((lama) => ({ ...lama, [t.id]: teks }))}
                            aria-label={`Jumlah alokasi untuk ${t.nomor}`}
                            className="h-8 text-right"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* PPh 23 di bawah alokasi (audit P6): "Hitung 2%" bergantung pada alokasinya. Dipisah dari "uang diterima" karena memang bukan uang yang
            masuk ke rekening — ia ditahan customer lalu disetorkannya ke kas
            negara atas nama perusahaan. Invoicenya tetap lunas. */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Bidang
            label="PPh 23 dipotong"
            nama="pph23_amount"
            galat={keadaan.galat?.pph23_amount}
          >
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <IsianRupiah id="pph23_amount" value={pph23} onChange={ubahPph} placeholder="0" />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={usulanPph.lte(0)}
                onClick={() => ubahPph(usulanPph.toFixed(0))}
              >
                Hitung 2%
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {usulanPph.gt(0)
                ? `2% dari harga makanan dan layanan perlengkapan: ${rupiah(usulanPph)}`
                : "Isi alokasinya dulu untuk menghitung 2% otomatis."}
            </p>
          </Bidang>

          <Bidang label="Nomor bukti potong" nama="pph23_bukti">
            <Input
              id="pph23_bukti"
              value={buktiPph}
              onChange={(e) => setBuktiPph(e.target.value)}
              placeholder="Nomor dari customer"
            />
            <p className="text-xs text-muted-foreground">
              Tanpa bukti potong, potongannya tidak bisa dikreditkan di SPT.
            </p>
          </Bidang>
        </div>
      </section>

      {/* Bagian sendiri (audit P11): isian kwitansi dulu menumpuk di bawah judul "Alokasi ke invoice". */}
      <section className="flex flex-col gap-4">
        <h2 className="eyebrow">Kwitansi</h2>
        {penandatangan.length ? (
          <div className="flex flex-col gap-2">
            <Label>Penandatangan kwitansi</Label>
            <PilihanChip pilihan={penandatangan.map((p) => ({ nilai: p.id, label: p.nama }))} nilai={ttd} onPilih={setTtdDipilih} label="Penandatangan kwitansi" />
            <p className="text-xs text-muted-foreground">
              {ttdDipilih ? "Dipilih sendiri." : ttdInvoice ? "Otomatis sama dengan penandatangan invoice yang dibayar — ketuk nama lain untuk mengganti." : "Pilih siapa yang menandatangani kwitansi."}
            </p>
          </div>
        ) : null}

        {/* Dua isian terpisah (audit 7 Des 2026): dulu "Catatan" tercetak sebagai "Untuk pembayaran" di kwitansi klien. */}
        <Bidang label="Untuk pembayaran (tercetak di kwitansi)" nama="receipt_for">
          <Input
            id="receipt_for"
            value={untuk}
            onChange={(e) => setUntuk(e.target.value)}
            maxLength={200}
            placeholder={`Kosongkan = otomatis "DP / Pelunasan invoice ${nomorDibayar.join(", ") || "…"}"`}
          />
        </Bidang>
        <Bidang label="Catatan internal (tidak tercetak)" nama="notes">
          <Textarea
            id="notes"
            rows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Nomor giro, nama pengirim, selisih kurs, atau keterangan lain untuk tim"
          />
        </Bidang>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-3 sm:px-8">
          {/* Bisa dicocokkan dengan mata (audit P6): diterima + PPh = dialokasikan; selisihnya diberi nama. */}
          <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
            <Angka label="Diterima" nilai={rupiah(diterima)} />
            {dipotong.gt(0) ? <Angka label="+ PPh 23" nilai={rupiah(dipotong)} /> : null}
            <Angka label="Dialokasikan" nilai={rupiah(jumlahAlokasi)} />
            <Angka
              label={selisih.gt(0) ? "Belum dialokasikan" : selisih.lt(0) ? "Kelebihan alokasi" : "Selisih"}
              nilai={rupiah(selisih.abs())}
              tebal
              peringatan={!selisih.isZero()}
            />
            {!selisih.isZero() && Object.keys(alokasi).length > 0 && menutup.gt(0) ? (
              <Button type="button" size="sm" variant="outline" onClick={() => setAlokasi(bagiRata(alokasi, menutup))}>
                Samakan
              </Button>
            ) : null}
          </dl>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" render={<Link href="/pembayaran" />}>
              Batal
            </Button>
            <Button type="submit" disabled={sedangKirim || mengunggah}>
              {sedangKirim ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  Menyimpan…
                </>
              ) : (
                idPembayaran ? "Simpan perubahan" : "Simpan payment"
              )}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function Bidang({
  label,
  nama,
  galat,
  wajib,
  children,
}: {
  label: string;
  nama: string;
  galat?: string;
  wajib?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={nama}>
        {label}
        {wajib ? <span className="text-muted-foreground"> *</span> : null}
      </Label>
      {children}
      {galat ? <p className="text-xs text-destructive">{galat}</p> : null}
    </div>
  );
}

function Angka({
  label,
  nilai,
  tebal,
  peringatan,
}: {
  label: string;
  nilai: string;
  tebal?: boolean;
  peringatan?: boolean;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`angka tabular-nums ${tebal ? "text-base font-semibold" : "text-sm"} ${
          peringatan ? "text-tempo" : ""
        }`}
      >
        {nilai}
      </dd>
    </div>
  );
}

export const FormPembayaran = denganDraf(FormPembayaranIsi, (p) => ({ kunci: `payment:${p.id ?? p.tandaiAwal ?? (p.pelangganAwal || "baru")}`, kata: "payment", ubah: Boolean(p.id) }));
