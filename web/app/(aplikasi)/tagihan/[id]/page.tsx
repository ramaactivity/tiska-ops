import { hariIniWib, hariWib, labelTanggal } from "@/lib/kalender";
import { riwayatPenagihan } from "@/lib/laporan-piutang";
import { teksRekening } from "@/lib/hitung/penagihan";
import { JENIS_ACARA, type JenisAcara } from "@/lib/hitung/acara";
import { TeksSyarat } from "@/components/teks-syarat";
import { ISTILAH, JENIS_PESANAN, type JenisPesanan, labelLayanan, labelLokasi, labelPajak, labelPpn } from "@/lib/istilah";
import { Fragment } from "react";

import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ArrowLeft, BadgeCheck, Calculator, ChefHat, CopyPlus, FileSpreadsheet, Lock, PencilLine, Printer, Receipt, ReceiptText, TriangleAlert, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";
import { notFound } from "next/navigation";

import { ToastTersimpan } from "@/components/toast-tersimpan";
import { TautkanQuotation } from "./tautkan-quotation";
import { TombolPengingat } from "./tombol-pengingat";
import { MenuLainnya } from "@/components/menu-lainnya";

import { Halaman, Pil, Td, Th } from "@/components/halaman";
import { BarisIsiPaket } from "@/components/isi-paket";
import { StatusTagihan } from "@/components/lencana-status";
import { SaringStatus } from "@/components/saring-status";
import { Button } from "@/components/ui/button";
import { HangatkanPdf } from "@/components/hangatkan-pdf";
import { prisma } from "@/lib/prisma";
import { labelSesi } from "@/lib/sesi";
import { jumlahHariAcara, ringkasTanggalAcara, ringkasTanggalAcaraPendek, tanggalAcaraDokumen } from "@/lib/tanggal";
import { bolehKelolaUang as kelolaUang, bolehUbahEvent } from "@/lib/peran";
import { TombolBuatEvent } from "../../penawaran/[id]/aksi-status";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { namaRekanan, opsiRekanan, orderRekanan } from "@/lib/rekanan";
import { bolehBuka } from "@/lib/navigasi";
import { bacaIzin } from "@/lib/izin";
import { DaftarJadwalProduksi } from "@/components/jadwal-produksi";
import { LABEL_JENIS_BAYAR, riwayatBayar } from "@/lib/hitung/riwayat-bayar";
import { ambilRincian } from "@/lib/laporan-penjualan";
import { labelBulan, nilaiPerBulan, rincianInvoice } from "@/lib/rincian-penjualan";
import { jadwalTermin, type StatusTermin } from "@/lib/hitung/termin";
import { bacaPengaturanBisnis } from "@/lib/pengaturan";

const LABEL_TERMIN: Record<StatusTermin, string> = { lunas: "Lunas", sebagian: "Sebagian", terlambat: "Terlambat", menunggu: "Menunggu" };
import { d, labelStatusInvoice, nilaiKelompok, perluTotalKelompok, romawi, rupiah } from "@/lib/uang";
import { KotakInvoiceLama } from "../../ikut-menu-pesta/loyalti/kotak-invoice-lama";
import { KotakRekanan } from "../../rekanan/kotak-rekanan";

export const metadata: Metadata = { title: "Detail invoice" };
const JENIS_TAGIH: Record<string, string> = { wa: "Pengingat WA", telepon: "Ditelepon", janji_bayar: "Janji bayar", catatan: "Catatan" };

export const dynamic = "force-dynamic";

/** D-261: hasil sinkron event sesudah simpan invoice, ditampilkan di toast tersimpan. */
const KABAR_EVENT: Record<string, string> = {
  dibuat: "Event baru ikut dibuat dari invoice ini. ",
  diperbarui: "Event ikut diperbarui — dapur membaca isi terbaru. ",
  gagal: "Event belum ikut diperbarui: buka event-nya lalu tekan Perbarui. ",
};

export default async function HalamanDetailTagihan({ params, searchParams }: PageProps<"/tagihan/[id]">) {
  const sesi = await wajibIzin("tagihan");

  const { id } = await params;
  const { tab: tabDipilih, tersimpan, sudah_ada: sudahAda, event: kabarEvent } = await searchParams;

  const t = await prisma.invoices.findFirst({
    where: { id: BigInt(id), ...hanyaMiliknya(sesi) },
    include: {
      customers: true,
      quotations: { select: { id: true, quotation_number: true, partner_id: true, events: { select: { id: true, name: true } } } },
      events: { select: { id: true, name: true }, take: 1 },
      partner_fees: { select: { id: true } },
      _count: { select: { retail_orders: true } },
      // Siapa yang membatalkan, untuk catatan pembatalannya.
      users_invoices_cancelled_byTousers: { select: { name: true } },
      payment_details: {
        orderBy: { id: "desc" },
        include: {
          payments: {
            select: {
              id: true,
              payment_number: true,
              payment_date: true,
              payment_method: true,
            },
          },
        },
      },
      invoice_charges: { orderBy: { id: "asc" } },
      invoice_event_dates: { orderBy: { event_date: "asc" } },
      invoice_items: {
        where: { parent_id: null },
        orderBy: { id: "asc" },
        include: {
          other_invoice_items: {
            orderBy: { id: "asc" },
            select: { id: true, item_name: true, unit: true, day: true, qty: true, pax: true, price: true, subtotal: true, note: true },
          },
        },
      },
    },
  });

  if (!t) notFound();
  // Rekanan & Partner Fee order ini (D-132) — hanya untuk yang boleh membuka menu Rekanan.
  const izin = await bacaIzin();
  const lihatRekanan = bolehBuka(sesi.peran, "rekanan", izin);
  // Invoice lama → stempel loyalti Ikut Menu Pesta (Rama 10 Nov 2026); invoice pesanan Ikut Menu Pesta sudah otomatis.
  const kotakLoyalti = bolehBuka(sesi.peran, "ikut-menu-pesta", izin) && !t._count.retail_orders && (t.status !== "cancelled" || t.loyalty_pax !== null);
  const [nmRekanan, pilihRekanan, feeIni] = lihatRekanan
    ? await Promise.all([namaRekanan([t.partner_id, t.quotations?.partner_id, t.customers.partner_id]), opsiRekanan(), orderRekanan({ idCustomer: t.customer_id }).then((o) => o.find((x) => x.idInvoice === id) ?? null)])
    : [new Map<string, string>(), [], null];
  const opsiDari = (x: bigint | null | undefined) => (x && nmRekanan.has(x.toString()) ? { id: x.toString(), label: nmRekanan.get(x.toString())! } : null);

  const sisa = d(t.grand_total).minus(d(t.paid_amount));
  const persenBayar = Number(t.grand_total) > 0 ? Math.min(100, Math.round((Number(t.paid_amount) / Number(t.grand_total)) * 100)) : 0;

  // Jadwal termin acuan (D-046) — hanya pesanan di atas booking fee.
  const termin = jadwalTermin({
    total: t.grand_total.toString(),
    dibayar: t.paid_amount.toString(),
    tanggalAcara: t.invoice_event_dates[0]?.event_date ?? t.event_date,
    aturan: (await bacaPengaturanBisnis()).termin,
  });
  const bolehKelolaUang = kelolaUang(sesi.peran);
  const belumLunas = ["unpaid", "partial", "overdue"].includes(t.status);

  const hariAcara = jumlahHariAcara(t.invoice_event_dates.map((b) => b.event_date));
  // Urutan & jenis tiap payment (DP / Cicilan / Pelunasan) — rumus yang sama dengan Excel Riwayat pembayaran.
  const hariAcaraDok = tanggalAcaraDokumen(t.invoice_event_dates, t.event_date, t.event_days);
  const riwayat = riwayatBayar(
    t.grand_total.toString(),
    [...t.payment_details].reverse().map((p) => ({ tanggal: p.payments.payment_date, nominal: p.amount_applied.toString(), p })),
    hariAcaraDok,
  );
  // Acara lintas bulan: invoice tetap satu, penjualannya dibagi ke bulan acara — rumus yang sama dengan Excel & dasbor.
  const kunciBulan = (x: Date) => x.toISOString().slice(0, 7);
  const perBulan =
    t.status !== "cancelled" && new Set(hariAcaraDok.map(kunciBulan)).size > 1
      ? await ambilRincian({ dari: "", sampai: "", pelanggan: "" }, {}, [t.id]).then(([inv]) => {
          if (!inv) return null;
          const baris = rincianInvoice(inv);
          return {
            bulan: [...nilaiPerBulan(baris)].sort(([a], [b]) => a.localeCompare(b)).map(([bulan, nilai]) => ({
              bulan,
              nilai,
              tanggal: ringkasTanggalAcaraPendek(hariAcaraDok.filter((x) => kunciBulan(x) === bulan)),
            })),
            perkiraan: baris.filter((b) => b.dasarTanggal.startsWith("Perkiraan")).length,
          };
        })
      : null;

  const acara = [
    ["Nama acara", t.event_type],
    ["Jenis acara", t.event_category ? (JENIS_ACARA[t.event_category as JenisAcara] ?? t.event_category) : null],
    // Diringkas dengan fungsi yang sama persis dengan yang dipakai dokumen
    // cetaknya, supaya layar dan cetakan tidak pernah menyebut hari berbeda.
    ["Tanggal acara", ringkasTanggalAcara(t.invoice_event_dates.map((b) => b.event_date))],
    ["Jumlah hari", hariAcara > 0 ? `${hariAcara} hari` : null],
    ["Berangkat dari Tiska", t.order_type === "retail" ? t.depart_time : null],
    [t.order_type === "retail" ? "Tiba di customer" : "Jam", t.event_time],
    ["Jumlah tamu", t.guest_count ? `${t.guest_count} orang` : null],
    ["Jenis pesanan", t.order_type ? JENIS_PESANAN[t.order_type as JenisPesanan] : null],
    [labelLokasi(t.order_type), t.venue],
    ["F&B planner", t.fnb_planner],
  ].filter(([, nilai]) => Boolean(nilai)) as [string, string][];

  // Tab (D-173): rincian, syarat, dan urusan lain tidak lagi bertumpuk dalam satu gulungan panjang.
  const adaSyarat = Boolean(t.show_payment_terms && t.payment_terms);
  const TAB = ["isi", ...(adaSyarat ? ["syarat"] : [])];
  const tab = typeof tabDipilih === "string" && TAB.includes(tabDipilih) ? tabDipilih : "";
  const kabar: { nada: "perhatian" | "netral"; isi: React.ReactNode }[] = [];
  // Dokumen yang sudah dipegang customer bukan lagi yang terbaru, dan nomornya sama persis.
  if (t.revision > 0)
    kabar.push({
      nada: "perhatian",
      isi: (
        <>
          Sudah <b className="text-foreground">direvisi {t.revision} kali</b>
          {t.revised_at ? `, terakhir ${format(t.revised_at, "d MMMM yyyy", { locale: localeId })}` : ""}. Dokumen yang dipegang customer bukan lagi yang terbaru; cetak ulang sebelum menagihkan sisanya.
        </>
      ),
    });
  if (t.sent_at && t.status !== "cancelled")
    kabar.push({
      nada: "netral",
      isi: (
        <>
          Ditandai <b className="text-foreground">terkirim ke customer {labelTanggal(hariWib(t.sent_at))}</b>. Mengubah isinya sekarang menjadi Revisi {t.revision + 1} (nomor tetap) — kirim ulang sesudahnya.
        </>
      ),
    });
  if (Number(t.paid_amount) > 0 && t.status !== "cancelled")
    kabar.push({
      nada: "netral",
      isi: (
        <>
          Sudah menerima payment, jadi rinciannya boleh diubah selama nilainya <b className="text-foreground">tidak turun di bawah {rupiah(t.paid_amount)}</b>. Kalau memang harus turun, kurangi dulu payment-nya.
        </>
      ),
    });
  // Satu order satu event (D-257): event quotation-nya, atau event yang lahir dari invoice ini.
  const eventOrder = t.quotations?.events ?? t.events[0] ?? null;
  const kataJadwal = t.order_type === "retail" ? "jadwal kirim" : "event";
  if (eventOrder && bolehBuka(sesi.peran, "event", izin))
    kabar.push({
      nada: "netral",
      isi: (
        <>
          Sudah punya {kataJadwal}:{" "}
          <Link href={`/event/${eventOrder.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
            {eventOrder.name}
          </Link>
        </>
      ),
    });
  else if (!eventOrder && t.status !== "cancelled" && !t._count.retail_orders && bolehUbahEvent(sesi.peran) && bolehBuka(sesi.peran, "event", izin))
    kabar.push({
      nada: "netral",
      isi: (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>
            Belum ada {kataJadwal} — {t.order_type === "retail" ? "driver, Delivery Order, dan Pengiriman" : "crew, kloter, dan Delivery Order"} dibuat dari situ.
          </span>
          <TombolBuatEvent id={t.id.toString()} dariInvoice label={t.order_type === "retail" ? "Buat jadwal kirim" : "Buat event"} />
        </span>
      ),
    });
  if (t.status === "cancelled")
    kabar.push({
      nada: "perhatian",
      isi: (
        <>
          {/* Alasannya ditampilkan di sini, bukan hanya tersimpan. */}
          <b className="text-foreground">Invoice ini dibatalkan</b>
          {t.cancelled_at ? ` pada ${format(t.cancelled_at, "d MMMM yyyy", { locale: localeId })}` : ""}
          {t.users_invoices_cancelled_byTousers ? ` oleh ${t.users_invoices_cancelled_byTousers.name}` : ""}
          {t.cancel_reason ? `: ${t.cancel_reason}` : ". Alasannya tidak tercatat; pembatalan ini terjadi sebelum alasannya diwajibkan."}
        </>
      ),
    });

  // Quotation customer yang sama, belum jadi invoice — untuk ditautkan (audit K9).
  const calonQuotation = t.quotations
    ? []
    : (
        await prisma.quotations.findMany({
          where: { ...hanyaMiliknya(sesi), customer_id: t.customer_id, status: { in: ["draft", "sent", "approved", "expired"] }, invoices: { none: {} } },
          orderBy: { id: "desc" },
          take: 6,
          select: { id: true, quotation_number: true, event_type: true, event_date: true },
        })
      ).map((q) => ({
        id: q.id.toString(),
        nomor: q.quotation_number,
        acara: [q.event_type, q.event_date ? format(q.event_date, "EEEE, d MMM yyyy", { locale: localeId }) : null].filter(Boolean).join(" · ") || "—",
      }));

  // Pengingat bayar dari sini (audit I2): semua invoice belum lunas customer ini, termasuk DP/pelunasan sebelum acara
  // yang tidak masuk Kartu Piutang. Mencatatnya butuh izin Kartu piutang.
  const panelTagih =
    belumLunas && sisa.gt(0) && bolehBuka(sesi.peran, "laporan-piutang", izin)
      ? await (async () => {
          const hariIni = hariIniWib();
          const [inv, riwayat, perusahaan] = await Promise.all([
            prisma.invoices.findMany({
              where: { customer_id: t.customer_id, status: { in: ["unpaid", "partial", "overdue"] }, ...hanyaMiliknya(sesi) },
              orderBy: { due_date: "asc" },
              select: { id: true, invoice_number: true, due_date: true, grand_total: true, paid_amount: true, event_type: true },
            }),
            riwayatPenagihan(t.customer_id.toString()),
            prisma.company_settings.findUnique({ where: { id: BigInt(1) }, select: { bank_name: true, bank_account_number: true, bank_account_holder: true } }),
          ]);
          const baris = inv.map((x) => {
            const tempo = x.due_date.toISOString().slice(0, 10);
            return {
              id: x.id.toString(),
              nomor: x.invoice_number,
              tempo,
              acara: x.event_type?.trim() || null,
              sisa: x.grand_total.minus(x.paid_amount).toFixed(0),
              terlambat: Math.max(0, Math.round((Date.parse(hariIni) - Date.parse(tempo)) / 86_400_000)),
            };
          });
          return {
            id: t.customer_id.toString(),
            nama: t.customers.name,
            kode: t.customers.customer_code,
            jenis: t.customers.client_type,
            rekening: teksRekening(perusahaan?.bank_name, perusahaan?.bank_account_number, perusahaan?.bank_account_holder),
            pic: t.customers.pic_name,
            hp: t.contact_phone || t.customers.phone,
            sisa: baris.reduce((s, b) => s + Number(b.sisa), 0).toFixed(0),
            terlambatNilai: baris.filter((b) => b.terlambat > 0).reduce((s, b) => s + Number(b.sisa), 0).toFixed(0),
            // Invoice ini dulu, lalu yang paling lama terlambat.
            invoice: [...baris].sort((a, b) => Number(b.id === t.id.toString()) - Number(a.id === t.id.toString()) || b.terlambat - a.terlambat),
            riwayat: riwayat.map((r) => ({
              id: r.id.toString(),
              teks: `${JENIS_TAGIH[r.kind] ?? r.kind}${r.users?.name ? ` oleh ${r.users.name.split(" ")[0]}` : ""}`,
              kapan: format(r.created_at, "d MMM, HH.mm", { locale: localeId }),
            })),
            bolehCatatBayar: bolehKelolaUang,
          };
        })()
      : null;

  return (
    <Halaman>
      <ToastTersimpan
        tampil={tersimpan === "1" || sudahAda === "1"}
        pesan={sudahAda === "1" ? `Quotation itu sudah punya invoice: ${t.invoice_number}` : `${t.invoice_number} tersimpan`}
        keterangan={
          sudahAda === "1"
            ? "Satu quotation hanya menjadi satu invoice — ini invoicenya."
            : `${KABAR_EVENT[String(kabarEvent)] ?? ""}Berikutnya: cetak lalu kirim PDF ke customer.`
        }
        aksi={sudahAda === "1" ? undefined : { label: "Cetak & kirim", href: `/tagihan/${t.id}/cetak`, tabBaru: true }}
      />
      <HangatkanPdf />
      <Link href="/tagihan" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary">
        <ArrowLeft className="size-4" />
        Semua invoice
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 pt-5 pb-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <ReceiptText className="size-7 shrink-0 text-primary-strong" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="font-mono text-xl font-bold tracking-tight text-primary-strong sm:text-[1.75rem]">{t.invoice_number}</h1>
            <StatusTagihan status={t.status} />
          </div>
          <p className="mt-2 text-[0.9375rem] text-muted-foreground">
            <Link href={`/pelanggan/${t.customers.id}`} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">{t.customers.name}</Link>{" · "}
            {format(t.invoice_date, "d MMMM yyyy", { locale: localeId })} · jatuh tempo{" "}
            {format(t.due_date, "d MMMM yyyy", { locale: localeId })}
            {t.quotations ? (
              <>
                {" · dari "}
                <Link href={`/penawaran/${t.quotations.id}`} className="nomor-dokumen text-primary underline-offset-4 hover:underline">
                  {t.quotations.quotation_number}
                </Link>
              </>
            ) : calonQuotation.length ? (
              <>
                {" · "}
                <TautkanQuotation idTagihan={t.id.toString()} calon={calonQuotation} />
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Satu tombol utama (audit I10): Catat pembayaran untuk finance selama belum lunas, selain itu Cetak &
              kirim. Excel, Dapur, Pakai lagi, Biaya masuk "Lainnya". */}
          <MenuLainnya
            butir={[
              { label: "Unduh Excel", href: `/tagihan/${t.id}/excel`, ikon: <FileSpreadsheet className="size-4" />, unduh: true },
              { label: "Lembar dapur", href: `/tagihan/${t.id}/dapur`, ikon: <ChefHat className="size-4" />, tabBaru: true },
              { label: "Pakai lagi", href: `/tagihan/baru?salin=${t.id}`, ikon: <CopyPlus className="size-4" /> },
              ...(bolehKelolaUang ? [{ label: "Biaya & margin", href: `/tagihan/${t.id}/margin`, ikon: <Calculator className="size-4" /> }] : []),
              // Lunas: mengubah invoice jarang benar (nota lunas sudah di tangan customer) — tetap bisa, lewat menu ini.
              ...(t.status === "paid" ? [{ label: "Ubah invoice ini", href: `/tagihan/${t.id}/ubah`, ikon: <PencilLine className="size-4" /> }] : []),
            ]}
          />
          {t.status === "paid" ? (
            <Button variant="outline" size="sm" render={<Link href={`/tagihan/baru?tambahan=${t.id}`} />}>
              <CopyPlus className="size-4" />
              Tagihan tambahan
            </Button>
          ) : t.status !== "cancelled" ? (
            <Button variant="outline" size="sm" render={<Link href={`/tagihan/${t.id}/ubah`} />}>
              <PencilLine className="size-4" />
              Ubah
            </Button>
          ) : null}
          {panelTagih ? <TombolPengingat d={panelTagih} /> : null}
          <Button
            variant={(bolehKelolaUang && belumLunas) || t.status === "paid" ? "outline" : "default"}
            size="sm"
            render={<a href={`/tagihan/${t.id}/cetak`} target="_blank" rel="noopener" />}
          >
            <Printer className="size-4" />
            Cetak &amp; kirim
          </Button>
          {/* Lunas → Nota Lunas jadi tombol utama (D-257): penutup order yang dikirim ke customer. */}
          {t.status === "paid" ? (
            <Button size="sm" render={<a href={`/tagihan/${t.id}/nota-lunas`} target="_blank" rel="noopener" />}>
              <BadgeCheck className="size-4" />
              Nota lunas
            </Button>
          ) : null}
          {bolehKelolaUang && belumLunas ? (
            <Button size="sm" render={<Link href={`/pembayaran/baru?tagihan=${t.id}`} />}>
              <Wallet className="size-4" />
              Catat pembayaran
            </Button>
          ) : null}
        </div>
      </header>

      {/* Ringkasan uang — bagian yang paling sering dicari orang di halaman ini */}
      <section className="mb-8 overflow-hidden kartu">
        <div className="grid grid-cols-1 divide-border sm:grid-cols-3 sm:divide-x">
          <AngkaBesar label="Nilai invoice" nilai={rupiah(t.grand_total)} />
          <AngkaBesar label="Sudah dibayar" nilai={rupiah(t.paid_amount)} keterangan={`${persenBayar}% terbayar`} />
          <AngkaBesar
            label="Sisa"
            nilai={rupiah(sisa)}
            menonjol
            peringatan={t.status === "overdue" && sisa.gt(0)}
            keterangan={labelStatusInvoice(t.status, t.paid_amount.toString())}
          />
        </div>
        {/* Progres pembayaran (D-161): sekali lirik tahu seberapa jauh tagihan ini. Satu warna, tanpa animasi. */}
        {t.status !== "cancelled" ? (
          <div className="h-1.5 bg-muted" role="progressbar" aria-label="Pembayaran" aria-valuenow={persenBayar} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full ${persenBayar >= 100 ? "bg-lunas" : "bg-primary"}`} style={{ width: `${persenBayar}%` }} />
          </div>
        ) : null}
      </section>

      <SaringStatus
        parameter="tab"
        pilihan={[
          { nilai: "", label: "Ringkasan" },
          { nilai: "isi", label: "Rincian & harga", jumlah: t.invoice_items.length },
          ...(adaSyarat ? [{ nilai: "syarat", label: "Syarat pembayaran" }] : []),
        ]}
      />

      <div className="pt-6">
        {tab === "" ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-8">
            <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
          <Kotak judul="Riwayat payment">
            {t.payment_details.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada payment masuk.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {riwayat.map(({ p, ke, dari, jenis, sisa: sisaSesudah }) => (
                  <li key={p.id.toString()} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">
                      <Link
                        href={`/pembayaran/${p.payments.id}`}
                        className="nomor-dokumen text-primary underline-offset-4 hover:underline"
                      >
                        {p.payments.payment_number}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {format(p.payments.payment_date, "d MMM yyyy", { locale: localeId })} · {dari > 1 ? `ke-${ke} · ` : ""}
                        <span className={jenis === "pelunasan" || jenis === "lunas_sekaligus" ? "font-medium text-lunas" : "font-medium text-foreground"}>
                          {LABEL_JENIS_BAYAR[jenis]}
                        </span>
                        {sisaSesudah.gt(0) ? ` · sisa ${rupiah(sisaSesudah)}` : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="angka text-sm font-medium tabular-nums">{rupiah(p.amount_applied)}</span>
                      {/* Kwitansi sekali ketuk dari invoice (pola Tetra Ops; audit K6). */}
                      <a
                        href={`/pembayaran/${p.payments.id}/kwitansi`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-medium text-primary hover:bg-muted pointer-coarse:min-h-11"
                        aria-label={`Kwitansi ${p.payments.payment_number}`}
                      >
                        <Receipt className="size-3.5" aria-hidden="true" />
                        Kwitansi
                      </a>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Kotak>
          {perBulan ? (
            <Kotak judul="Penjualan per bulan acara">
              <ul className="flex flex-col gap-2.5">
                {perBulan.bulan.map((b) => (
                  <li key={b.bulan} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 text-sm">
                      {labelBulan(b.bulan)}
                      {b.tanggal ? <span className="block text-xs text-muted-foreground">{b.tanggal}</span> : null}
                    </span>
                    <span className="angka shrink-0 text-sm font-medium tabular-nums">{rupiah(b.nilai)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 text-xs text-muted-foreground">
                Invoice tetap satu; di laporan penjualan nilainya masuk ke bulan acaranya.
                {perBulan.perkiraan > 0
                  ? ` ${perBulan.perkiraan} baris tanpa tanggal ikut baris di atasnya — tulis tanggal di nama baris supaya tepat.`
                  : ""}
              </p>
            </Kotak>
          ) : null}
          {termin.length > 1 && t.status !== "cancelled" ? (
            <Kotak judul="Termin pembayaran">
              <ul className="flex flex-col gap-2.5">
                {termin.map((x) => (
                  <li key={x.label} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 text-sm">
                      {x.label}
                      <span className="block text-xs text-muted-foreground">
                        {x.jatuhTempo ? `paling lambat ${format(x.jatuhTempo, "d MMM yyyy", { locale: localeId })}` : "saat pemesanan"}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="angka text-sm font-medium tabular-nums">{rupiah(x.nominal)}</span>
                      <Pil nada={x.status === "lunas" ? "baik" : x.status === "terlambat" ? "perhatian" : "netral"}>
                        {LABEL_TERMIN[x.status]}
                      </Pil>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 text-xs text-muted-foreground">Acuan dari Angka Bisnis; kesepakatan dengan customer bisa berbeda.</p>
            </Kotak>
          ) : null}
              {kabar.length ? (
                <Kotak judul="Catatan penting">
                  <ul className="flex flex-col gap-3 text-[0.9375rem] text-muted-foreground">
                    {kabar.map((k, i) => (
                      <li key={i} className="flex gap-3">
                        {k.nada === "perhatian" ? (
                          <TriangleAlert className="mt-0.5 size-[18px] shrink-0 text-perhatian" aria-hidden="true" />
                        ) : (
                          <Lock className="mt-0.5 size-[18px] shrink-0 text-subtle-foreground" aria-hidden="true" />
                        )}
                        <span className="min-w-0">{k.isi}</span>
                      </li>
                    ))}
                  </ul>
                </Kotak>
              ) : null}
          {lihatRekanan ? (
            <KotakRekanan
              jenis="invoice"
              idDokumen={id}
              nilai={opsiDari(t.partner_id)}
              warisan={opsiDari(t.quotations?.partner_id)}
              usulan={opsiDari(t.customers.partner_id)}
              opsi={pilihRekanan}
              terkunci={Boolean(t.partner_fees)}
              keterangan={feeIni ? `Partner Fee ${String(feeIni.fee.pct).replace(".", ",")}% × nilai makanan = ${rupiah(feeIni.fee.jumlah)} · ${feeIni.status === "dibayar" ? "sudah dibayar" : feeIni.status === "siap" ? "siap dibayar" : "dibayar setelah klien lunas"}` : null}
            />
          ) : null}
          {kotakLoyalti ? <KotakInvoiceLama idInvoice={id} pax={t.loyalty_pax} saran={Math.max(4, t.guest_count ?? 4)} lunas={t.status === "paid"} /> : null}
              {t.notes ? (
                <Kotak judul="Catatan untuk klien">
                  <p className="text-[0.9375rem] whitespace-pre-wrap text-muted-foreground">{t.notes}</p>
                </Kotak>
              ) : null}
              {/* D-212: hanya untuk tim — tercetak di PO to Kitchen, tidak di dokumen klien. */}
              {t.kitchen_notes ? (
                <Kotak judul="Catatan untuk dapur & tim">
                  <p className="text-[0.9375rem] whitespace-pre-wrap">{t.kitchen_notes}</p>
                </Kotak>
              ) : null}
              {/* docs/24 M1: jadwal produksi dapur menempel ke pesanan ini (Ikut Menu Pesta lewat programnya). */}
              {t.status !== "cancelled" && !t._count.retail_orders && t.invoice_event_dates.length ? (
                <Kotak judul="Jadwal produksi dapur">
                  <DaftarJadwalProduksi
                    kunci={`invoice-${id}`}
                    tanggal={t.invoice_event_dates.map((d) => d.event_date.toISOString().slice(0, 10))}
                    bolehUbah={bolehBuka(sesi.peran, "jadwal-masak", izin)}
                  />
                </Kotak>
              ) : null}
            </div>
            <aside className="flex min-w-0 flex-col gap-6 lg:gap-8">
              {/* Gaya kwitansi (D-161): label kecil di kiri, isi di kanan, garis putus-putus. */}
              <Kotak judul="Customer">
                <DaftarIsi
                  baris={[
                    ["Nama", <span key="n" className="font-medium">{t.customers.name}</span>],
                    ["Kode", <span key="k" className="nomor-dokumen">{t.customers.customer_code}</span>],
                    ["Kontak", [t.contact_person, t.contact_phone].filter(Boolean).join(" · ") || null],
                    ["CC", [t.contact_cc_name, t.contact_cc_phone].filter(Boolean).join(" · ") || null],
                    ["Alamat", t.customers.address],
                  ]}
                />
              </Kotak>
              {acara.length > 0 ? (
                <Kotak judul={t.order_type === "retail" ? "Pengiriman" : "Detail acara"}>
                  <DaftarIsi baris={acara} />
                </Kotak>
              ) : null}
            </aside>
          </div>
        ) : null}

        {tab === "isi" ? (
          <div className="overflow-hidden kartu">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    {/* Kolom & istilah sama dengan dokumen cetak & form (D-157). */}
                    <Th className="w-12">No</Th>
                    <Th>Deskripsi</Th>
                    <Th className="w-14 text-right">Day</Th>
                    <Th className="w-16 text-right">Qty</Th>
                    <Th className="w-16 text-right">Pax</Th>
                    <Th className="w-20">Vol.</Th>
                    <Th className="w-32 text-right">Harga Satuan</Th>
                    <Th className="w-36 text-right">Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {[...t.invoice_items.filter((x) => x.kind !== "alat"), ...t.invoice_items.filter((x) => x.kind === "alat")].map((b, i, semua) => {
                    // Sewa alat (D-209) di bawah menu, bernomor 1, 2, 3 — sama dengan kertasnya (menu tetap I, II, III).
                    const pertamaAlat = semua.findIndex((x) => x.kind === "alat");
                    const nomor = b.kind === "alat" ? String(i - pertamaAlat + 1) : romawi(i + 1);
                    // Sub-item berharga mendapat barisnya sendiri, bernomor
                    // V.1, V.2 — sama seperti di dokumen cetak. Yang tak
                    // berharga tetap menumpang sebagai rincian isi paket.
                    const berharga = b.other_invoice_items.filter((a) => Number(a.subtotal) > 0);
                    const rincian = b.other_invoice_items.filter((a) => Number(a.subtotal) <= 0);
                    // Judul adalah baris yang tidak menagih apa pun —
                    // ditentukan oleh angkanya sendiri, bukan oleh anaknya.
                    // Aturan yang sama persis dengan dokumen cetaknya.
                    const judulKelompok = Number(b.qty) * Number(b.price) <= 0;

                    // Dinilai dengan aturan yang sama persis dengan dokumen
                    // cetaknya — dua tempat yang menghitung sendiri-sendiri
                    // akan menyimpang tanpa ada yang menegur.
                    const kelompok = {
                      subtotal: b.subtotal,
                      anak: b.other_invoice_items.map((a) => ({ subtotal: a.subtotal })),
                    };

                    return (
                      <Fragment key={b.id.toString()}>
                    {i === pertamaAlat ? (
                      <tr className="border-b bg-muted/40">
                        <Td colSpan={8} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          Sewa alat
                        </Td>
                      </tr>
                    ) : null}
                    <tr className={`${rincian.length ? "" : "border-b"} last:border-0 [&>td]:align-top`}>
                      <Td className="nomor-dokumen text-muted-foreground">{nomor}</Td>
                      <Td>
                        <span className="font-medium">{b.item_name}</span>
                        {b.is_compliment ? (
                          <span className="ml-2 text-xs text-muted-foreground">(compliment)</span>
                        ) : null}
                        {b.note ? <div className="text-xs whitespace-pre-line text-muted-foreground italic">{b.note}</div> : null}
                        {b.session_date || b.session_label || b.session_time ? (
                          <div className="text-xs font-medium text-muted-foreground">
                            {labelSesi({ tanggal: b.session_date, jenis: b.session_label, jam: b.session_time })}
                          </div>
                        ) : null}
                        {b.charge_ppn ? (
                          <span className="ml-2 text-xs text-muted-foreground">(sewa alat · PPN)</span>
                        ) : !b.charge_service ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            (tanpa layanan)
                          </span>
                        ) : null}
                      </Td>
                      <Td className="angka text-right tabular-nums text-muted-foreground">
                        {judulKelompok ? "" : Number(b.day).toLocaleString("id-ID")}
                      </Td>
                      <Td className="angka text-right tabular-nums text-muted-foreground">
                        {judulKelompok ? "" : Number(b.qty).toLocaleString("id-ID")}
                      </Td>
                      <Td className="angka text-right tabular-nums text-muted-foreground">
                        {judulKelompok ? "" : (b.pax && b.pax > 0 ? b.pax : 1).toLocaleString("id-ID")}
                      </Td>
                      <Td className="text-muted-foreground">{judulKelompok ? "" : (b.unit ?? "")}</Td>
                      <Td className="angka text-right whitespace-nowrap tabular-nums text-muted-foreground">
                        {judulKelompok ? "" : rupiah(b.price)}
                      </Td>
                      <Td className="angka text-right font-medium whitespace-nowrap tabular-nums">
                        {judulKelompok ? (
                          ""
                        ) : b.is_compliment ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          rupiah(b.subtotal)
                        )}
                      </Td>
                    </tr>
                    {/* Isi paket selebar tabel, mengalir ke beberapa kolom (D-174). */}
                    <BarisIsiPaket rincian={rincian} rentang={7} />

                        {berharga.map((a, j) => (
                          <tr key={a.id.toString()} className="border-b last:border-0 [&>td]:align-top">
                            <Td className="nomor-dokumen text-muted-foreground">
                              {`${nomor}.${j + 1}`}
                            </Td>
                            <Td className="pl-7">
                              {a.item_name}
                              {a.note ? <div className="text-xs whitespace-pre-line text-muted-foreground italic">{a.note}</div> : null}
                            </Td>
                            <Td className="angka text-right tabular-nums text-muted-foreground">
                              {Number(a.day).toLocaleString("id-ID")}
                            </Td>
                            <Td className="angka text-right tabular-nums text-muted-foreground">
                              {Number(a.qty).toLocaleString("id-ID")}
                            </Td>
                            <Td className="angka text-right tabular-nums text-muted-foreground">
                              {(a.pax && a.pax > 0 ? a.pax : 1).toLocaleString("id-ID")}
                            </Td>
                            <Td className="text-muted-foreground">{a.unit ?? ""}</Td>
                            <Td className="angka text-right whitespace-nowrap tabular-nums text-muted-foreground">
                              {rupiah(a.price)}
                            </Td>
                            <Td className="angka text-right font-medium whitespace-nowrap tabular-nums">
                              {b.is_compliment ? (
                                <span className="text-muted-foreground">—</span>
                              ) : (
                                rupiah(a.subtotal)
                              )}
                            </Td>
                          </tr>
                        ))}
                        {perluTotalKelompok(kelompok) ? (
                          <tr className="border-b bg-muted/30 last:border-0">
                            <Td>{""}</Td>
                            <Td className="font-medium" colSpan={6}>
                              Total {nomor}
                            </Td>
                            <Td className="angka text-right font-semibold tabular-nums">
                              {rupiah(nilaiKelompok(kelompok))}
                            </Td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <dl className="flex flex-col gap-1.5 border-t bg-muted/20 px-4 py-4 text-sm">
              <BarisTotal label="Subtotal" nilai={rupiah(t.subtotal)} />
              {t.pb1_enabled && Number(t.pb1_amount) > 0 ? (
                <BarisTotal label={labelPajak(t.pb1_percent?.toString())} nilai={rupiah(t.pb1_amount)} />
              ) : null}
              {Number(t.service_charge_amount) > 0 ? (
                <BarisTotal
                  label={t.service_charge_label?.trim() || labelLayanan(t.service_charge_percent?.toString(), t.service_charge_minimum?.toString())}
                  nilai={rupiah(t.service_charge_amount)}
                />
              ) : null}
              {/* Delivery dan biaya tambahan ditaruh SESUDAH kedua pungutan,
                  urutan yang sama dengan dokumen cetaknya — supaya angka di
                  layar bisa dicocokkan baris demi baris dengan yang dikirim. */}
              {Number(t.ppn_amount) > 0 ? (
                <BarisTotal label={labelPpn(t.ppn_percent?.toString())} nilai={rupiah(t.ppn_amount)} />
              ) : null}
              {Number(t.delivery_amount) > 0 ? (
                <BarisTotal label={ISTILAH.delivery} nilai={rupiah(t.delivery_amount)} />
              ) : null}
              {t.invoice_charges.map((b) => (
                <BarisTotal key={b.id.toString()} label={b.label} nilai={rupiah(b.amount)} />
              ))}
              <div className="mt-1.5 flex items-baseline justify-between border-t pt-2.5">
                <dt className="font-medium">Total invoice</dt>
                <dd className="angka text-base font-semibold tabular-nums">
                  {rupiah(t.grand_total)}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}

        {tab === "syarat" ? (
          <Kotak judul="Syarat pembayaran">
            <TeksSyarat teks={t.payment_terms ?? ""} lapang className="max-w-[80ch] text-[0.9375rem] leading-relaxed text-muted-foreground" />
          </Kotak>
        ) : null}
      </div>
    </Halaman>
  );
}

function AngkaBesar({
  label,
  nilai,
  keterangan,
  menonjol,
  peringatan,
}: {
  label: string;
  nilai: string;
  keterangan?: string;
  menonjol?: boolean;
  peringatan?: boolean;
}) {
  return (
    <div className="px-5 py-5 sm:px-7">
      <p className="label-kecil">{label}</p>
      <p
        className={`angka mt-1.5 font-semibold tracking-[-0.025em] tabular-nums ${
          menonjol ? "text-[1.625rem]" : "text-[1.375rem]"
        } ${peringatan ? "text-tempo" : ""}`}
      >
        {nilai}
      </p>
      {keterangan ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{keterangan}</p>
      ) : null}
    </div>
  );
}

function BarisTotal({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="angka tabular-nums">{nilai}</dd>
    </div>
  );
}

function Kotak({
  judul,
  children,
  className,
}: {
  judul: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`kartu p-5 sm:p-7 ${className ?? ""}`}>
      <h2 className="eyebrow pb-3">{judul}</h2>
      {children}
    </section>
  );
}

/** Daftar label–isi bergaya kwitansi: label kecil abu di kiri, isi di kanan, dipisah garis putus-putus. */
function DaftarIsi({ baris }: { baris: [string, React.ReactNode][] }) {
  return (
    <dl className="flex flex-col divide-y divide-dashed divide-border text-[0.9375rem]">
      {baris
        .filter(([, nilai]) => nilai !== null && nilai !== undefined && nilai !== "")
        .map(([label, nilai]) => (
          <div key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 py-2.5 first:pt-0 last:pb-0">
            <dt className="text-[0.8125rem] text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-wrap">{nilai}</dd>
          </div>
        ))}
    </dl>
  );
}

