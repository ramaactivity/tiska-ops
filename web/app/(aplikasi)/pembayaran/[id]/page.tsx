import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ArrowLeft, BadgeCheck, Banknote, ChevronRight, FileCheck2, PencilLine, Receipt, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ToastTersimpan } from "@/components/toast-tersimpan";
import { Halaman } from "@/components/halaman";
import { KartuAngka } from "@/components/kartu-angka";
import { StatusTagihan } from "@/components/lencana-status";
import { HangatkanPdf } from "@/components/hangatkan-pdf";
import { bacaPengaturanBisnis } from "@/lib/pengaturan";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";
import { d, rupiah } from "@/lib/uang";

import { KwitansiMeterai } from "./kwitansi-meterai";

export const metadata: Metadata = { title: "Detail payment" };
export const dynamic = "force-dynamic";

const LABEL_METODE: Record<string, string> = {
  cash: "Tunai",
  transfer: "Transfer bank",
  giro: "Giro",
  lainnya: "Lainnya",
};

export default async function HalamanDetailPembayaran({
  params,
  searchParams,
}: PageProps<"/pembayaran/[id]">) {
  await wajibIzin("pembayaran");

  const { id } = await params;
  const { tersimpan } = await searchParams;

  const p = await prisma.payments.findUnique({
    where: { id: BigInt(id) },
    include: {
      customers: true,
      users: { select: { name: true } },
      payment_details: {
        orderBy: { id: "asc" },
        include: {
          invoices: {
            select: {
              id: true,
              invoice_number: true,
              due_date: true,
              grand_total: true,
              paid_amount: true,
              status: true,
              quotations: { select: { id: true, quotation_number: true } },
            },
          },
        },
      },
    },
  });

  if (!p) notFound();
  // Kwitansi = uang + PPh 23 yang dipotong (sama dengan lib/kwitansi.ts).
  const nilaiKwitansi = d(p.total_amount).plus(d(p.pph23_amount));
  const batasMeterai = (await bacaPengaturanBisnis()).materai.batas;

  // Momen selesai: status tiap invoice sesudah uang ini masuk + jalan ke kwitansi (audit P5).
  const ringkasStatus = p.payment_details
    .map((b) => {
      const sisa = d(b.invoices.grand_total).minus(d(b.invoices.paid_amount));
      return `${b.invoices.invoice_number} ${b.invoices.status === "paid" ? "lunas" : `sisa ${rupiah(sisa)}`}`;
    })
    .join(" · ");

  const lunas = p.payment_details.map((b) => b.invoices).filter((t) => t.status === "paid");

  return (
    <Halaman>
      <ToastTersimpan
        tampil={tersimpan === "1"}
        pesan={`${p.payment_number} tersimpan`}
        keterangan={ringkasStatus || undefined}
        aksi={{ label: "Buka kwitansi", href: `/pembayaran/${p.id}/kwitansi`, tabBaru: true }}
      />
      <HangatkanPdf />
      <Link href="/pembayaran" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary">
        <ArrowLeft className="size-4" />
        Semua pembayaran
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 pt-5 pb-8">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <Banknote className="size-7 shrink-0 text-primary-strong" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="font-mono text-xl font-bold tracking-tight text-primary-strong sm:text-[1.75rem]">{p.payment_number}</h1>
          </div>
          <p className="mt-2 text-[0.9375rem] text-muted-foreground">
            <Link href={`/pelanggan/${p.customers.id}`} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">{p.customers.name}</Link>
            {" · "}
            {format(p.payment_date, "d MMMM yyyy", { locale: localeId })} ·{" "}
            {LABEL_METODE[p.payment_method] ?? p.payment_method}
            {p.bank_cash ? ` · ${p.bank_cash}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Kwitansi = yang dikirim ke klien sesudah uang masuk → tombol utama (audit P5). */}
          <Button size="sm" render={<a href={`/pembayaran/${p.id}/kwitansi`} target="_blank" rel="noopener" />}>
            <Receipt className="size-4" />
            Kwitansi
          </Button>
          {/* Pembayaran ini melunasi invoice → nota lunasnya bisa langsung dikirim (D-258). */}
          {lunas.map((t) => (
            <Button key={t.id.toString()} variant="outline" size="sm" render={<a href={`/tagihan/${t.id}/nota-lunas`} target="_blank" rel="noopener" />}>
              <BadgeCheck className="size-4" />
              {lunas.length > 1 ? `Nota lunas ${t.invoice_number}` : "Nota lunas"}
            </Button>
          ))}
          <Button variant="outline" size="sm" render={<Link href={`/pembayaran/${p.id}/ubah`} />}>
            <PencilLine className="size-4" />
            Ubah
          </Button>
        </div>
      </header>

      <section className="mb-8 grid grid-cols-1 gap-3 rounded-[22px] bg-[image:var(--hero)] p-3 sm:grid-cols-3">
        <KartuAngka
          label="Uang diterima"
          nilai={rupiah(p.total_amount)}
          menonjol
          warna="hijau"
          keterangan={
            Number(p.pph23_amount) > 0 ? "masuk ke rekening" : undefined
          }
        />
        <KartuAngka label="Dari customer" warna="biru" nilai={p.customers.name} teks />
        <KartuAngka
          label="Menutup"
          warna="ungu"
          nilai={`${p.payment_details.length} invoice`}
          teks
          keterangan={p.users ? `Dicatat oleh ${p.users.name}` : undefined}
        />
      </section>


      {/* Dua kolom (D-161, gaya halaman kwitansi): isi pokok — invoice yang ditutup, bukti, PPh — di kiri;
          meterai kwitansi ringkas di kanan. Dulu instruksi meterai yang panjang menguasai halaman. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
      <div className="flex min-w-0 flex-col gap-6">
      <section className="kartu p-5 sm:p-7">
        <h2 className="eyebrow">Alokasi ke invoice</h2>
        <p className="pt-1 pb-4 text-sm text-muted-foreground">Invoice yang ditutup pembayaran ini. Ketuk untuk membuka.</p>

        {/* Daftar ringkas (D-161), bukan tabel 5 kolom: muat di kolom kiri tanpa angka & nomor patah per baris. */}
        <ul className="flex flex-col gap-1">
          {p.payment_details.map((baris) => (
            <li key={baris.id.toString()}>
              <Link
                href={`/tagihan/${baris.invoices.id}`}
                className="group -mx-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-3 py-3 transition-[background-color,transform] duration-200 ease-out hover:bg-muted/60 active:scale-[0.99]"
              >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/[0.07] text-primary">
                <ReceiptText className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="nomor-dokumen text-primary">{baris.invoices.invoice_number}</span>
                  <StatusTagihan status={baris.invoices.status} />
                </div>
                <span className="text-xs text-muted-foreground">
                  jatuh tempo {format(baris.invoices.due_date, "EEEE, d MMM yyyy", { locale: localeId })}
                  {baris.invoices.quotations ? ` · dari ${baris.invoices.quotations.quotation_number}` : ""}
                </span>
              </div>
              <div className="flex flex-col items-end gap-0.5 text-right">
                <span className="uang text-base whitespace-nowrap">{rupiah(baris.amount_applied)}</span>
                <span className="text-xs whitespace-nowrap text-muted-foreground">
                  dari {rupiah(baris.invoices.grand_total)} · sisa {rupiah(d(baris.invoices.grand_total).minus(d(baris.invoices.paid_amount)))}
                </span>
              </div>
              <ChevronRight className="size-4 shrink-0 text-subtle-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {p.transfer_proof ? (
        <a
          href={`/pembayaran/${p.id}/bukti`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 w-fit items-center gap-2 rounded-full border border-lunas-garis bg-lunas-halus px-4 text-sm font-medium text-lunas hover:underline"
        >
          <FileCheck2 className="size-4" />
          Lihat bukti transfer
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">
          Belum ada bukti transfer.{" "}
          <Link href={`/pembayaran/${p.id}/ubah`} className="font-medium text-primary underline-offset-4 hover:underline">
            Upload lewat Ubah
          </Link>
        </p>
      )}

      {/* PPh 23 disebut terpisah: uang yang masuk ke rekening memang lebih
          kecil daripada yang menutup invoice, dan tanpa keterangan ini
          selisihnya terbaca sebagai kesalahan pencatatan. */}
      {Number(p.pph23_amount) > 0 ? (
        <section className="rounded-2xl border bg-muted/30 px-5 py-4 text-sm">
          <p className="font-medium">
            PPh 23 dipotong {rupiah(p.pph23_amount)} · menutup{" "}
            {rupiah(d(p.total_amount).plus(d(p.pph23_amount)))}
          </p>
          <p className="mt-1 text-muted-foreground">
            {p.pph23_bukti
              ? `Bukti potong ${p.pph23_bukti}. `
              : "Nomor bukti potong belum diisi. Tanpa itu potongannya tidak bisa dikreditkan di SPT. "}
            Yang dipotong sudah disetorkan customer ke kas negara atas nama perusahaan, jadi
            invoicenya tetap lunas.
          </p>
        </section>
      ) : null}


      {p.receipt_for ? (
        <section className="kartu p-5 sm:p-7">
          <h2 className="eyebrow pb-3">Untuk pembayaran (di kwitansi)</h2>
          <p className="text-sm whitespace-pre-wrap">{p.receipt_for}</p>
        </section>
      ) : null}
      {p.notes ? (
        <section className="kartu p-5 sm:p-7">
          <h2 className="eyebrow pb-3">Catatan internal</h2>
          <p className="text-sm whitespace-pre-wrap text-muted-foreground">{p.notes}</p>
        </section>
      ) : null}
      </div>
      <aside className="lg:sticky lg:top-3">
        <KwitansiMeterai
            ringkas
          id={p.id.toString()}
          perlu={nilaiKwitansi.gt(batasMeterai)}
          batas={rupiah(batasMeterai)}
          jumlah={rupiah(nilaiKwitansi)}
          cara={p.receipt_stamp_mode}
          tanggal={p.receipt_stamped_at ? format(p.receipt_stamped_at, "d MMMM yyyy", { locale: localeId }) : null}
        />
      </aside>
      </div>
    </Halaman>
  );
}

