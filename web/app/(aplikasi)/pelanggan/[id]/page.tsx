import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ArrowLeft, Building2, CalendarCheck, CalendarRange, ChevronRight, Gift, Handshake, type LucideIcon, MapPin, Phone, Receipt, UserRound, Users } from "lucide-react";
import type { Prisma } from "@prisma/client";
import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";
import { notFound } from "next/navigation";

import { BingkaiTabel, Halaman, KeadaanKosong, Td, Th } from "@/components/halaman";
import { KartuAngka, PapanAngka } from "@/components/kartu-angka";
import { SaringStatus } from "@/components/saring-status";
import { StatusPenawaran, StatusTagihan } from "@/components/lencana-status";
import { nomorWa } from "@/lib/hitung/penagihan";
import { JENIS_KLIEN, type JenisKlien, tebakJenisKlien } from "@/lib/hitung/rekanan";
import { ambilKartuPiutang } from "@/lib/kartu-piutang";
import { hariIniWib, labelTanggal } from "@/lib/kalender";
import { bacaIzin } from "@/lib/izin";
import { bolehBuka } from "@/lib/navigasi";
import { opsiRekanan as bacaOpsiRekanan } from "@/lib/rekanan";
import { kartuPelanggan } from "@/lib/loyalti";
import { prisma } from "@/lib/prisma";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { rupiah } from "@/lib/uang";

import { AksiKepala } from "./aksi-kepala";

export const metadata: Metadata = { title: "Kartu piutang customer" };
export const dynamic = "force-dynamic";

export default async function HalamanKartuCustomer({
  params,
  searchParams,
}: PageProps<"/pelanggan/[id]">) {
  const sesi = await wajibIzin("pelanggan");

  const { id } = await params;
  // Tab (D-176): mutasi yang panjang dipisah dari profil.
  const { tab: t } = await searchParams;
  const tab = t === "mutasi" || t === "riwayat" ? t : "";
  const kartu = await ambilKartuPiutang(id, hanyaMiliknya(sesi));
  if (!kartu) notFound();

  const { customer, baris, totalInvoice, totalBayar, sisa } = kartu;
  const lunas = sisa.lte(0);
  // Profil (D-132): jenis klien, kanal, rekanan pembawa, kartu loyalti.
  const milik = hanyaMiliknya(sesi);
  const [profil, loyalti, izin, opsiRekanan, invoices, quotationTerbuka] = await Promise.all([
    prisma.customers.findUniqueOrThrow({
      where: { id: BigInt(customer.id) },
      select: {
        name: true,
        customer_code: true,
        address: true,
        phone: true,
        email: true,
        npwp: true,
        pic_name: true,
        is_test: true,
        client_type: true,
        referral_partners: { select: { id: true, name: true } },
        _count: { select: { retail_orders: { where: { status: "aktif" } }, invoices: { where: { OR: [{ order_type: "event" }, { order_type: null }], status: { not: "cancelled" } } } } },
      },
    }),
    kartuPelanggan(hariIniWib(), [BigInt(customer.id)]),
    bacaIzin(),
    bacaOpsiRekanan(),
    // Riwayat (audit 28): invoice terbaru dulu, tiap invoice membawa payment & kwitansinya.
    prisma.invoices.findMany({
      where: { customer_id: BigInt(customer.id), ...milik },
      orderBy: [{ invoice_date: "desc" }, { id: "desc" }],
      select: {
        id: true,
        invoice_number: true,
        invoice_date: true,
        event_date: true,
        event_type: true,
        status: true,
        grand_total: true,
        paid_amount: true,
        quotations: { select: { id: true, quotation_number: true } },
        payment_details: {
          orderBy: { id: "asc" },
          select: { id: true, amount_applied: true, payments: { select: { id: true, payment_number: true, payment_date: true } } },
        },
      },
    }),
    prisma.quotations.findMany({
      where: { customer_id: BigInt(customer.id), ...milik, status: { in: ["draft", "sent", "approved"] }, invoices: { none: {} } },
      orderBy: { id: "desc" },
      select: { id: true, quotation_number: true, status: true, event_type: true, event_date: true, grand_total: true },
    }),
  ]);
  const boleh = {
    penawaran: bolehBuka(sesi.peran, "penawaran", izin),
    tagihan: bolehBuka(sesi.peran, "tagihan", izin),
    pembayaran: bolehBuka(sesi.peran, "pembayaran", izin),
  };
  const wa = nomorWa(customer.telepon ?? null);
  const jenisKlien = (profil.client_type ?? tebakJenisKlien(profil.name)) as JenisKlien;
  const invoiceBaris = baris.filter((b) => b.debit.gt(0));
  const kartuLoyalti = loyalti.get(customer.id.toString()) ?? [];

  const profilBaris: { ikon: LucideIcon; label: string; isi: React.ReactNode }[] = [
    {
      ikon: Building2,
      label: "Jenis klien",
      isi: (
        <>
          {JENIS_KLIEN[jenisKlien]}
          {profil.client_type ? "" : <span className="text-muted-foreground"> (tebakan)</span>}
        </>
      ),
    },
    {
      ikon: CalendarCheck,
      label: "Pesanan",
      isi:
        [profil._count.invoices ? `${profil._count.invoices} catering event` : null, profil._count.retail_orders ? `${profil._count.retail_orders} retail / Ikut Menu Pesta` : null].filter(Boolean).join(" · ") ||
        "Belum ada",
    },
    ...(invoiceBaris.length
      ? [
          {
            ikon: CalendarRange,
            label: "Invoice pertama sampai terakhir",
            isi: `${format(invoiceBaris[0].tanggal, "d MMM yyyy", { locale: localeId })} sampai ${format(invoiceBaris.at(-1)!.tanggal, "d MMM yyyy", { locale: localeId })}`,
          },
        ]
      : []),
    {
      ikon: Handshake,
      label: "Dibawa oleh rekanan",
      isi: profil.referral_partners ? (
        <Link href={`/rekanan/${profil.referral_partners.id}`} className="text-primary underline-offset-4 hover:underline">
          {profil.referral_partners.name}
        </Link>
      ) : (
        "Tidak ada"
      ),
    },
    ...kartuLoyalti.map(({ program: lp, kartu: k }) => ({
      ikon: Gift,
      label: lp.nama,
      isi: `${k.stempel} dari ${k.syarat} pesanan${k.hadiah.some((h) => h.status === "tersedia") ? ", punya hadiah" : ""}`,
    })),
  ];
  const kontak: { ikon: LucideIcon; label: string; isi: string | null | undefined; href?: string }[] = [
    { ikon: UserRound, label: "PIC", isi: customer.pic },
    // Diketuk → chat WhatsApp (audit C4).
    { ikon: Phone, label: "Telepon", isi: customer.telepon, href: wa ? `https://wa.me/${wa}` : undefined },
    { ikon: MapPin, label: "Alamat", isi: customer.alamat },
  ];

  return (
    <Halaman>
      <Link href="/pelanggan" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary">
        <ArrowLeft className="size-4" />
        Semua customer
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 pt-5 pb-8">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <Users className="size-7 shrink-0 text-primary-strong" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="text-[1.375rem] leading-tight font-bold tracking-[-0.025em] text-balance text-primary-strong sm:text-[2.125rem]">{customer.nama}</h1>
          </div>
          <p className="mt-2 text-[0.9375rem] text-muted-foreground">
            <span className="nomor-dokumen">{customer.kode}</span>
            {customer.pic ? ` · ${customer.pic}` : ""}
          </p>
        </div>
        <AksiKepala
          pelanggan={{
            id: customer.id.toString(),
            customer_code: profil.customer_code,
            name: profil.name,
            address: profil.address,
            phone: profil.phone,
            email: profil.email,
            npwp: profil.npwp,
            pic_name: profil.pic_name,
            is_test: profil.is_test,
            client_type: profil.client_type,
            rekanan: profil.referral_partners ? { id: profil.referral_partners.id.toString(), label: profil.referral_partners.name } : null,
          }}
          opsiRekanan={opsiRekanan}
          wa={wa}
          boleh={boleh}
          adaSisa={!lunas}
        />
      </header>

      <PapanAngka kolom={3} className="mb-8">
        <KartuAngka label="Total invoice" warna="biru" nilai={rupiah(totalInvoice)} />
        <KartuAngka label="Sudah dibayar" nilai={rupiah(totalBayar)} warna="hijau" />
        <KartuAngka label="Sisa piutang" nilai={rupiah(sisa)} menonjol warna={lunas ? "ungu" : "kuning"} keterangan={lunas ? "Lunas" : undefined} />
      </PapanAngka>

      <SaringStatus
        parameter="tab"
        pilihan={[
          { nilai: "", label: "Ringkasan" },
          { nilai: "riwayat", label: "Riwayat transaksi", jumlah: invoices.length + quotationTerbuka.length },
          { nilai: "mutasi", label: "Mutasi piutang", jumlah: baris.length },
        ]}
      />

      <div className="pt-6">
        {tab === "" ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-8">
            <section className="kartu p-5 sm:p-7">
              <h2 className="eyebrow pb-5">Profil</h2>
              <dl className="flex flex-col gap-5">
                {profilBaris.map(({ ikon: Ikon, label, isi }) => (
                  <div key={label} className="flex gap-3.5">
                    <Ikon className="mt-0.5 size-[18px] shrink-0 text-subtle-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <div className="min-w-0">
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="pt-0.5 text-[0.9375rem] font-medium">{isi}</dd>
                    </div>
                  </div>
                ))}
              </dl>
              <Link href={`/pelanggan/${customer.id}?tab=mutasi`} scroll={false} className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
                Lihat mutasi piutang
                <ChevronRight className="size-4" aria-hidden="true" />
              </Link>
            </section>
            <section className="kartu p-5 sm:p-7">
              <h2 className="eyebrow pb-5">Kontak</h2>
              {kontak.some((x) => x.isi) ? (
                <dl className="flex flex-col gap-5">
                  {kontak
                    .filter((x) => x.isi)
                    .map(({ ikon: Ikon, label, isi, href }) => (
                      <div key={label} className="flex gap-3.5">
                        <Ikon className="mt-0.5 size-[18px] shrink-0 text-subtle-foreground" strokeWidth={1.75} aria-hidden="true" />
                        <div className="min-w-0">
                          <dt className="text-sm text-muted-foreground">{label}</dt>
                          <dd className="pt-0.5 text-[0.9375rem] whitespace-pre-line">
                            {href ? (
                              <a href={href} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">
                                {isi}
                              </a>
                            ) : (
                              isi
                            )}
                          </dd>
                        </div>
                      </div>
                    ))}
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada kontak tercatat.</p>
              )}
            </section>
            {invoices.length ? (
              <section className="kartu p-5 sm:p-7 lg:col-span-2">
                <h2 className="eyebrow pb-2">Invoice terakhir</h2>
                <DaftarInvoice invoices={invoices.slice(0, 5)} />
                {invoices.length > 5 || quotationTerbuka.length ? (
                  <Link href={`/pelanggan/${customer.id}?tab=riwayat`} scroll={false} className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
                    Lihat semua riwayat
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Link>
                ) : null}
              </section>
            ) : null}
          </div>
        ) : tab === "riwayat" ? (
          <div className="flex flex-col gap-6">
            {quotationTerbuka.length ? (
              <section className="kartu p-5 sm:p-7">
                <h2 className="eyebrow pb-2">Quotation yang belum jadi invoice</h2>
                <ul className="divide-y divide-border-row">
                  {quotationTerbuka.map((q) => (
                    <li key={q.id.toString()} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3.5">
                      <div className="min-w-0">
                        <Link href={`/penawaran/${q.id}`} className="nomor-dokumen font-medium text-primary underline-offset-4 hover:underline">
                          {q.quotation_number}
                        </Link>
                        <p className="pt-0.5 text-sm text-muted-foreground">{acaraDari(q.event_type, q.event_date)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="angka text-[0.9375rem] tabular-nums">{rupiah(q.grand_total)}</span>
                        <StatusPenawaran status={q.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section className="kartu p-5 sm:p-7">
              <h2 className="eyebrow pb-2">Invoice &amp; payment</h2>
              {invoices.length ? (
                <DaftarInvoice invoices={invoices} denganPayment />
              ) : (
                <p className="py-3 text-sm text-muted-foreground">Customer ini belum punya invoice.</p>
              )}
            </section>
          </div>
        ) : (
          <>
            <p className="pb-4 text-sm text-muted-foreground">
              Seluruh invoice dan pembayaran berurutan waktu, termasuk yang sudah lunas. Invoice yang dibatalkan tidak ikut karena tidak pernah menjadi piutang.
            </p>
            <BingkaiTabel>
              {baris.length === 0 ? (
                <KeadaanKosong
                  judul="Belum ada mutasi"
                  keterangan="Customer ini belum punya invoice maupun payment."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <Th className="w-28">Tanggal</Th>
                        <Th className="w-40">Dokumen</Th>
                        <Th>Keterangan</Th>
                        <Th className="w-36 text-right">Invoice</Th>
                        <Th className="w-36 text-right">Bayar</Th>
                        <Th className="w-36 text-right">Saldo</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {baris.map((b) => (
                        <tr key={b.kunci} className="border-b border-border-row last:border-0 hover:bg-muted/40">
                          <Td className="whitespace-nowrap text-muted-foreground">
                            {format(b.tanggal, "d MMM yy", { locale: localeId })}
                          </Td>
                          <Td>
                            <Link
                              href={b.tautan}
                              className="nomor-dokumen text-primary underline-offset-4 hover:underline"
                            >
                              {b.nomor}
                            </Link>
                          </Td>
                          <Td className="text-muted-foreground">{b.keterangan ?? ""}</Td>
                          <Td className="angka text-right tabular-nums">
                            {b.debit.gt(0) ? rupiah(b.debit) : ""}
                          </Td>
                          <Td className="angka text-right tabular-nums">
                            {b.kredit.gt(0) ? rupiah(b.kredit) : ""}
                          </Td>
                          <Td className="angka text-right font-medium tabular-nums">
                            {rupiah(b.saldo)}
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t bg-muted/40 font-semibold">
                        <Td className="whitespace-nowrap">Saldo akhir</Td>
                        <Td />
                        <Td className="text-xs font-normal text-muted-foreground">
                          {baris.length} mutasi
                        </Td>
                        <Td className="angka text-right tabular-nums">{rupiah(totalInvoice)}</Td>
                        <Td className="angka text-right tabular-nums">{rupiah(totalBayar)}</Td>
                        <Td className={`angka text-right tabular-nums ${lunas ? "" : "text-sebagian"}`}>
                          {rupiah(sisa)}
                        </Td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </BingkaiTabel>
          </>
        )}
      </div>
    </Halaman>
  );
}

function acaraDari(jenis: string | null, tanggal: Date | null): string {
  return [jenis, tanggal ? labelTanggal(tanggal.toISOString().slice(0, 10)) : null].filter(Boolean).join(" · ") || "Tanpa tanggal acara";
}

type BarisInvoice = {
  id: bigint;
  invoice_number: string;
  invoice_date: Date;
  event_date: Date | null;
  event_type: string | null;
  status: string;
  grand_total: Prisma.Decimal;
  paid_amount: Prisma.Decimal;
  quotations: { id: bigint; quotation_number: string } | null;
  payment_details: { id: bigint; amount_applied: Prisma.Decimal; payments: { id: bigint; payment_number: string; payment_date: Date } }[];
};

/** Satu baris per invoice (audit 28): nomor, acara, asal quotation, status, sisa — lalu payment & kwitansinya. */
function DaftarInvoice({ invoices, denganPayment = false }: { invoices: BarisInvoice[]; denganPayment?: boolean }) {
  return (
    <ul className="divide-y divide-border-row">
      {invoices.map((v) => {
        const sisa = v.grand_total.minus(v.paid_amount);
        return (
          <li key={v.id.toString()} className="py-3.5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
              <div className="min-w-0">
                <Link href={`/tagihan/${v.id}`} className="nomor-dokumen font-medium text-primary underline-offset-4 hover:underline">
                  {v.invoice_number}
                </Link>
                <p className="pt-0.5 text-sm text-muted-foreground">
                  {acaraDari(v.event_type, v.event_date)}
                  {v.quotations ? (
                    <>
                      {" · dari "}
                      <Link href={`/penawaran/${v.quotations.id}`} className="nomor-dokumen underline-offset-4 hover:text-primary hover:underline">
                        {v.quotations.quotation_number}
                      </Link>
                    </>
                  ) : null}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="angka text-[0.9375rem] tabular-nums">{rupiah(v.grand_total)}</p>
                  {v.status !== "paid" && v.status !== "cancelled" && sisa.gt(0) ? (
                    <p className="angka text-xs text-muted-foreground tabular-nums">sisa {rupiah(sisa)}</p>
                  ) : null}
                </div>
                <StatusTagihan status={v.status} />
              </div>
            </div>
            {denganPayment && v.payment_details.length ? (
              <ul className="mt-2.5 flex flex-col gap-1.5 border-l-2 border-border-row pl-3.5">
                {v.payment_details.map((d) => (
                  <li key={d.id.toString()} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="text-muted-foreground">{labelTanggal(d.payments.payment_date.toISOString().slice(0, 10))}</span>
                    <Link href={`/pembayaran/${d.payments.id}`} className="nomor-dokumen underline-offset-4 hover:text-primary hover:underline">
                      {d.payments.payment_number}
                    </Link>
                    <span className="angka tabular-nums">{rupiah(d.amount_applied)}</span>
                    <Link href={`/pembayaran/${d.payments.id}/kwitansi`} className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline">
                      <Receipt className="size-3.5" aria-hidden="true" />
                      Kwitansi
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
