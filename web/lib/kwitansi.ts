import "server-only";

import { cache } from "react";

import { nomorTiskaBerikutnya, simpanDenganKodeUnik } from "./nomor";
import { bacaPengaturanBisnis } from "./pengaturan";
import { tandaTanganDokumen } from "./penandatangan";
import { prisma } from "./prisma";
import { terbilang } from "./terbilang";
import { jenisSetoran } from "./hitung/penagihan";
import { d } from "./uang";

export type IsiKwitansi = {
  nomor: string;
  tanggal: Date;
  dari: string;
  jumlah: string;
  terbilang: string;
  untuk: string;
  pph23: string;
  /** Nomor bukti potong PPh 23; null = belum ada. */
  buktiPph23: string | null;
  metode: string;
  perlu_materai: boolean;
  nilai_materai: number;
  perusahaan: { nama: string; logo: string | null };
  penandatangan: { nama: string | null; tautan: string | null; adaCap: boolean };
};

const LABEL_METODE: Record<string, string> = { cash: "Tunai", transfer: "Transfer bank", giro: "Giro", lainnya: "Lainnya" };

/**
 * Nomor kwitansi KWT/TC/YYMM/NNN — diberikan sekali saat pertama dibuka, lalu tetap (D-045).
 * YYMM = bulan TANGGAL BAYAR, bukan bulan kwitansi dibuka: payment lama (Oktober) bernomor KWT/TC/2610/….
 */
async function pastikanNomor(id: bigint, ada: string | null, tanggalBayar: Date): Promise<string> {
  if (ada) return ada;
  await simpanDenganKodeUnik(
    () => nomorTiskaBerikutnya("payments", "receipt_number", "KWT", prisma, tanggalBayar),
    (nomor) => prisma.payments.updateMany({ where: { id, receipt_number: null }, data: { receipt_number: nomor } }),
  );
  const p = await prisma.payments.findUniqueOrThrow({ where: { id }, select: { receipt_number: true } });
  return p.receipt_number!;
}

/** Satu kali per permintaan: judul tab (nama berkas PDF) dan isi memakai nomor yang sama. */
export const isiKwitansi = cache(async (idTeks: string): Promise<IsiKwitansi | null> => {
  if (!/^\d+$/.test(idTeks)) return null;
  const id = BigInt(idTeks);
  const [p, perusahaan, bisnis] = await Promise.all([
    prisma.payments.findUnique({
      where: { id },
      include: {
        customers: { select: { name: true } },
        payment_details: {
          orderBy: { id: "asc" },
          include: {
            invoices: {
              select: {
                invoice_number: true,
                event_type: true,
                signatory_id: true,
                status: true,
                payment_details: { select: { payment_id: true, payments: { select: { payment_date: true } } } },
              },
            },
          },
        },
      },
    }),
    prisma.company_settings.findUnique({ where: { id: BigInt(1) } }),
    bacaPengaturanBisnis(),
  ]);
  if (!p) return null;

  // Yang menutup invoice = uang masuk + PPh 23 yang dipotong customer.
  const jumlah = d(p.total_amount).plus(d(p.pph23_amount));
  const invoice = p.payment_details.map((x) => x.invoices.invoice_number + (x.invoices.event_type ? ` (${x.invoices.event_type})` : ""));
  // DP / Pembayaran ke-n / Pelunasan (audit P11) — hanya bila semua invoice yang dibayar sejenis.
  const jenisTiap = p.payment_details.map((x) =>
    jenisSetoran(
      x.invoices.payment_details.map((y) => ({ id: y.payment_id.toString(), tanggal: y.payments.payment_date.toISOString().slice(0, 10) })),
      p.id.toString(),
      x.invoices.status === "paid",
    ),
  );
  const jenis = new Set(jenisTiap).size === 1 ? jenisTiap[0] : "Pembayaran";
  // Penandatangan yang dipilih di payment; payment lama (kosong) ikut penandatangan invoice-nya (D-129).
  const ttd = await tandaTanganDokumen({
    idPenandatangan: p.signatory_id ?? p.payment_details.find((x) => x.invoices.signatory_id)?.invoices.signatory_id ?? null,
    namaCadangan: perusahaan?.signature_name ?? null,
    jalurCadangan: perusahaan?.signature_path ?? null,
  });

  return {
    nomor: await pastikanNomor(id, p.receipt_number, p.payment_date),
    tanggal: p.payment_date,
    dari: p.customers.name,
    jumlah: jumlah.toFixed(0),
    terbilang: terbilang(jumlah.toFixed(0)),
    // notes = catatan internal, TIDAK tercetak (audit 7 Des 2026); teks kwitansi punya kolomnya sendiri.
    untuk: p.receipt_for?.trim() || (invoice.length ? `${jenis} invoice ${invoice.join(", ")}` : "Pembayaran"),
    pph23: d(p.pph23_amount).toFixed(0),
    buktiPph23: p.pph23_bukti?.trim() || null,
    metode: [LABEL_METODE[p.payment_method] ?? p.payment_method, p.bank_cash].filter(Boolean).join(" · "),
    perlu_materai: jumlah.gt(bisnis.materai.batas),
    nilai_materai: bisnis.materai.nilai,
    perusahaan: {
      nama: perusahaan?.company_name ?? "PT. TISKA CIPTA IMAJI",
      logo: perusahaan?.logo_path?.startsWith("http") ? perusahaan.logo_path : null,
    },
    penandatangan: { nama: ttd.nama, tautan: ttd.tautan, adaCap: Boolean(ttd.adaCap) },
  };
});

/**
 * Pengingat e-meterai (D-130) hanya untuk payment yang dicatat di Tiska Ops — data lama tidak ikut diingatkan.
 * Dulu 2 Nov (fitur dibuat); digeser ke saat data aplikasi lama dipindah (D-144), karena payment yang dicatat
 * di aplikasi lama 2–10 Nov (mis. PAY-2026-0055) kwitansinya diurus di luar Tiska Ops.
 */
export const MULAI_PENGINGAT_METERAI = new Date("2026-11-10T16:22:00+07:00");

/**
 * Kwitansi wajib meterai (uang + PPh 23 di atas batas Angka Bisnis) yang belum diberi meterai — e-meterai belum
 * diunggah, meterai fisik belum ditandai, dan tidak ditandai "tidak perlu". Dipakai daftar Payment & notifikasi pagi Finance.
 */
export async function kwitansiBelumBermeterai(): Promise<{ id: string; nomor: string; pelanggan: string; jumlah: number }[]> {
  const [calon, bisnis] = await Promise.all([
    prisma.payments.findMany({
      where: { receipt_stamp_mode: null, created_at: { gte: MULAI_PENGINGAT_METERAI } },
      orderBy: { payment_date: "asc" },
      select: { id: true, payment_number: true, total_amount: true, pph23_amount: true, customers: { select: { name: true } } },
    }),
    bacaPengaturanBisnis(),
  ]);
  return calon
    .map((p) => ({ id: p.id.toString(), nomor: p.payment_number, pelanggan: p.customers.name, jumlah: Number(d(p.total_amount).plus(d(p.pph23_amount))) }))
    .filter((p) => p.jumlah > bisnis.materai.batas);
}
