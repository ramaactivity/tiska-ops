"use server";

import { revalidatePath } from "next/cache";

import { bacaAlasanPembatalan } from "@/lib/pembatalan";
import { batalkanEventInvoice } from "@/lib/pembatalan-event";
import { hariIniWib } from "@/lib/kalender";
import { bolehKelolaUang } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, pastikanIzin } from "@/lib/rbac";

/* ==========================================================================
   TINDAKAN PADA TAGIHAN

   Tagihan tidak punya alur persetujuan seperti penawaran. Yang ada hanya
   status pembayaran, dan itu dihitung dari pembayaran yang masuk — bukan
   diubah manual. Satu-satunya perubahan status yang dilakukan orang adalah
   pembatalan.
   ========================================================================== */

export async function batalkanTagihan(id: string, alasan: string): Promise<void> {
  const sesi = await pastikanIzin("tagihan");

  // Alasannya diperiksa LEBIH DULU, sebelum apa pun disentuh. Memeriksanya
  // belakangan akan membatalkan dokumennya lalu gagal menyimpan alasannya,
  // dan yang tertinggal adalah pembatalan tanpa keterangan.
  const baca = bacaAlasanPembatalan(alasan);
  if (!baca.ok) throw new Error(baca.pesan);

  const tagihan = await prisma.invoices.findUnique({
    where: { id: BigInt(id) },
    select: { paid_amount: true, status: true, invoice_number: true },
  });
  if (!tagihan) throw new Error("Invoice tidak ditemukan.");

  if (Number(tagihan.paid_amount) > 0) {
    throw new Error(
      "Invoice yang sudah menerima payment tidak bisa dibatalkan. Hapus payment-nya lebih dulu.",
    );
  }

  await prisma.invoices.update({
    where: { id: BigInt(id) },
    data: {
      status: "cancelled",
      cancel_reason: baca.alasan,
      cancelled_at: new Date(),
      cancelled_by: BigInt(sesi.id),
      updated_at: new Date(),
    },
  });
  // D-262: event order ini ikut batal (bila tak ada invoice lain yang masih hidup).
  await batalkanEventInvoice(BigInt(id), tagihan.invoice_number, baca.alasan, BigInt(sesi.id));

  revalidatePath("/tagihan");
  revalidatePath(`/tagihan/${id}`);
  revalidatePath("/event");
}

export async function hapusTagihan(id: string): Promise<void> {
  const sesi = await pastikanIzin("tagihan");
  // Tombolnya hanya tampil untuk pengelola uang; server ikut menjaga, karena
  // tindakan ini bisa dipanggil langsung dengan nomor.
  if (!bolehKelolaUang(sesi.peran)) throw new Error("Hanya Finance/owner yang bisa menghapus invoice.");

  const tagihan = await prisma.invoices.findUnique({
    where: { id: BigInt(id) },
    select: {
      paid_amount: true,
      payment_details: { take: 1, select: { id: true } },
      invoice_margins: { select: { status: true } },
    },
  });
  if (!tagihan) return;

  if (Number(tagihan.paid_amount) > 0 || tagihan.payment_details.length > 0) {
    throw new Error("Invoice ini sudah punya catatan payment, jadi tidak bisa dihapus.");
  }
  if (tagihan.invoice_margins?.status === "final") {
    throw new Error("Margin invoice ini sudah difinalisasi, jadi tidak bisa dihapus.");
  }

  // Baris item, biaya, dan margin ikut terhapus lewat aturan cascade.
  await prisma.invoices.delete({ where: { id: BigInt(id) } });

  revalidatePath("/tagihan");
}

/**
 * Menandai tagihan yang sudah lewat jatuh tempo.
 *
 * Hanya menyentuh yang belum lunas dan belum dibatalkan. Dijalankan saat
 * daftar dibuka, supaya status di layar tidak pernah bertentangan dengan
 * tanggalnya.
 */
export async function tandaiJatuhTempo(): Promise<void> {
  // Batas hari WIB (kolom tanggal), sama dengan hitungStatusInvoice.
  await prisma.invoices.updateMany({
    where: { status: { in: ["unpaid", "partial"] }, due_date: { lt: new Date(hariIniWib()) } },
    data: { status: "overdue" },
  });
}

/**
 * Menautkan invoice yang dibuat tanpa quotation ke quotation customer yang
 * sama (audit Transaksi K9). Tanpa ini quotation lama tetap menawarkan "Buat
 * invoice" — peluang invoice dobel — dan rantai dokumennya putus. Quotation
 * yang ditautkan ditandai disetujui (invoice terbit = customer setuju); event
 * dari quotation itu ikut menunjuk invoice ini.
 */
export async function tautkanQuotation(idTagihan: string, idQuotation: string): Promise<void> {
  const sesi = await pastikanIzin("tagihan");
  if (!/^\d+$/.test(idTagihan) || !/^\d+$/.test(idQuotation)) throw new Error("Nomor tidak valid.");

  await prisma.$transaction(async (tx) => {
    const t = await tx.invoices.findFirst({
      where: { id: BigInt(idTagihan), ...hanyaMiliknya(sesi) },
      select: { customer_id: true, quotation_id: true },
    });
    if (!t) throw new Error("Invoice tidak ditemukan.");
    if (t.quotation_id) throw new Error("Invoice ini sudah tertaut ke quotation.");

    const q = await tx.quotations.findFirst({
      where: { id: BigInt(idQuotation), ...hanyaMiliknya(sesi) },
      select: { customer_id: true, status: true, invoices: { take: 1, select: { invoice_number: true } } },
    });
    if (!q) throw new Error("Quotation tidak ditemukan.");
    if (q.customer_id !== t.customer_id) throw new Error("Quotation itu milik customer lain.");
    if (q.invoices[0]) throw new Error(`Quotation itu sudah menjadi ${q.invoices[0].invoice_number}.`);
    if (q.status === "rejected") throw new Error("Quotation itu ditolak — tidak bisa ditautkan.");

    // Event yang sudah lahir dari invoice ini (D-257) ikut menempel ke quotation-nya; satu order tetap satu event.
    const [evQuotation, evInvoice] = await Promise.all([
      tx.events.findUnique({ where: { quotation_id: BigInt(idQuotation) }, select: { id: true } }),
      tx.events.findFirst({ where: { invoice_id: BigInt(idTagihan), quotation_id: null }, select: { id: true } }),
    ]);
    if (evQuotation && evInvoice) throw new Error("Invoice dan quotation ini sama-sama sudah punya event — tidak bisa digabung otomatis.");
    if (evInvoice) await tx.events.update({ where: { id: evInvoice.id }, data: { quotation_id: BigInt(idQuotation) } });

    await tx.invoices.update({ where: { id: BigInt(idTagihan) }, data: { quotation_id: BigInt(idQuotation), updated_at: new Date() } });
    if (q.status !== "approved") {
      await tx.quotations.update({ where: { id: BigInt(idQuotation) }, data: { status: "approved", updated_at: new Date() } });
    }
    await tx.events.updateMany({ where: { quotation_id: BigInt(idQuotation), invoice_id: null }, data: { invoice_id: BigInt(idTagihan) } });
  });

  revalidatePath(`/tagihan/${idTagihan}`);
  revalidatePath(`/penawaran/${idQuotation}`);
  revalidatePath("/penawaran");
}

/**
 * Tandai invoice sudah dikirim ke customer (D-255) — dari panel cetak. Sesudahnya, mengubah invoice ini menjadi
 * revisi (nomor tetap, pil "Revisi n") supaya customer tidak memegang dua PDF bernomor sama dengan isi berbeda.
 */
export async function tandaiInvoiceTerkirim(idTagihan: string): Promise<void> {
  const sesi = await pastikanIzin("tagihan");
  if (!/^\d+$/.test(idTagihan)) throw new Error("Nomor tidak valid.");
  const r = await prisma.invoices.updateMany({
    where: { id: BigInt(idTagihan), ...hanyaMiliknya(sesi), sent_at: null },
    data: { sent_at: new Date() },
  });
  if (r.count) revalidatePath(`/tagihan/${idTagihan}`);
}
