import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Filter, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";

import { DrafTertunda } from "@/components/draf-tertunda";
import {
  BingkaiTabel,
  Halaman,
  KeadaanKosong,
  KepalaHalaman,
  RingkasanTabel,
  Td,
  Th,
} from "@/components/halaman";
import { KartuAngka, PapanAngka } from "@/components/kartu-angka";
import { StatusTagihan } from "@/components/lencana-status";
import { Pencarian } from "@/components/pencarian";
import { SaringStatus } from "@/components/saring-status";
import { ThUrut } from "@/components/th-urut";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { BarisKontak } from "@/components/baris-kontak";
import { cariPic, namaPic } from "@/lib/kontak";
import {
  cocokSaringPengakuan,
  LABEL_SARING_PENGAKUAN,
  pengakuanDokumen,
  saringPengakuanSah,
} from "@/lib/pengakuan";
import { ringkasTanggalAcaraPendek, tanggalAcaraDokumen } from "@/lib/tanggal";
import { bolehKelolaUang as kelolaUang } from "@/lib/peran";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { d, rupiah } from "@/lib/uang";
import { bacaUrut, urutkan } from "@/lib/urut";
import { hariIniWib } from "@/lib/kalender";
import { selisihHari } from "@/lib/hitung/penagihan";

import { quotationSiapInvoice } from "@/lib/quotation-siap";

import { tandaiJatuhTempo } from "./actions";
import { TombolBuatInvoice } from "./tombol-buat-invoice";
import { AksiBaris } from "./aksi-baris";

export const metadata: Metadata = { title: "Invoice" };
export const dynamic = "force-dynamic";

const BELUM_LUNAS = ["unpaid", "partial", "overdue"];

const STATUS = [
  { nilai: "", label: "Semua" },
  // "Belum lunas" = belum + sebagian + terlambat, sama dengan kartu di atasnya (audit I7).
  { nilai: "belum-lunas", label: "Belum lunas" },
  { nilai: "partial", label: "Sebagian" },
  { nilai: "overdue", label: "Terlambat" },
  { nilai: "paid", label: "Lunas" },
  { nilai: "cancelled", label: "Dibatalkan" },
];

export default async function HalamanTagihan({ searchParams }: PageProps<"/tagihan">) {
  const sesi = await wajibIzin("tagihan");

  await tandaiJatuhTempo();

  const { cari, status, pengakuan, urut } = await searchParams;
  const kunci = typeof cari === "string" ? cari.trim() : "";
  const saring = typeof status === "string" ? status : "";

  // Penyaring dari kartu Dashboard. Keputusannya diambil di lib/pengakuan.ts,
  // modul yang sama yang dipakai Dashboard untuk menghitung kartunya —
  // kalau keduanya menyaring sendiri-sendiri, kartunya menyebut sebelas
  // sementara daftarnya berisi sembilan, tanpa galat apa pun.
  const saringPengakuan =
    typeof pengakuan === "string" && saringPengakuanSah(pengakuan) ? pengakuan : null;

  const semua = await prisma.invoices.findMany({
    where: {
      ...hanyaMiliknya(sesi),
      ...(kunci
        ? {
            OR: [
              { invoice_number: { contains: kunci, mode: "insensitive" } },
              { po_reference: { contains: kunci, mode: "insensitive" } },
              { quotations: { quotation_number: { contains: kunci, mode: "insensitive" } } },
              { customers: { name: { contains: kunci, mode: "insensitive" } } },
              { event_type: { contains: kunci, mode: "insensitive" } },
              // Nama PIC ikut dicari, dengan aturan yang sama persis dengan
              // yang menentukan nama mana yang TAMPIL di barisnya.
              ...cariPic(kunci),
            ],
          }
        : {}),
    },
    orderBy: { id: "desc" },
    select: {
      id: true,
      invoice_number: true,
      invoice_date: true,
      due_date: true,
      event_type: true,
      grand_total: true,
      paid_amount: true,
      status: true,
      contact_person: true,
      customers: { select: { name: true, pic_name: true } },
      // Hanya dibutuhkan penyaring pengakuan. Kolom lamanya ikut diambil:
      // sebagian besar invoice menyimpan tanggal acaranya HANYA di situ.
      event_date: true,
      event_days: true,
      invoice_event_dates: { select: { event_date: true } },
    },
  });

  // Disaring SESUDAH terambil, bukan di dalam kueri: pengakuan adalah
  // keputusan per dokumen yang tidak bisa dinyatakan sebagai syarat SQL.
  const sekarang = new Date();
  const dasar = saringPengakuan
    ? semua.filter((t) =>
        cocokSaringPengakuan(
          saringPengakuan,
          {
            hasil: pengakuanDokumen(
              {
                grand_total: t.grand_total,
                paid_amount: t.paid_amount,
                tanggalAcara: tanggalAcaraDokumen(
                  t.invoice_event_dates,
                  t.event_date,
                  t.event_days,
                ),
              },
              sekarang,
            ),
            dueDate: t.due_date,
            acaraTerakhir: tanggalAcaraDokumen(
              t.invoice_event_dates,
              t.event_date,
              t.event_days,
            ).reduce<Date | null>((a, b) => (a === null || b > a ? b : a), null),
            tanggalAcara: tanggalAcaraDokumen(t.invoice_event_dates, t.event_date, t.event_days),
          },
          sekarang,
        ),
      )
    : semua;

  // Status disaring sesudah terambil supaya panel angka & jumlah per tab
  // memakai himpunan yang sama dengan daftarnya.
  const sisaDari = (t: (typeof semua)[number]) => d(t.grand_total).minus(d(t.paid_amount));
  const { kolom, arah } = bacaUrut(urut, ["nomor", "customer", "tempo", "nilai", "sisa"] as const, "-nomor");
  const daftar = urutkan(
    saring ? dasar.filter((t) => (saring === "belum-lunas" ? BELUM_LUNAS.includes(t.status) : t.status === saring)) : dasar,
    (t) =>
      kolom === "nomor"
        ? Number(t.id)
        : kolom === "customer"
          ? t.customers.name
          : kolom === "tempo"
            ? t.due_date
            : kolom === "nilai"
              ? Number(t.grand_total)
              : t.status === "paid" || t.status === "cancelled"
                ? 0
                : sisaDari(t).toNumber(),
    arah,
  );
  const per = (...st: string[]) => dasar.filter((t) => st.includes(t.status));
  const jumlahSisa = (xs: typeof dasar) => rupiah(xs.reduce((j, t) => j.plus(sisaDari(t)), d(0)));
  const terlambat = per("overdue");
  const belumLunas = per(...BELUM_LUNAS);
  // Siapa yang harus ditagih minggu ini: belum lewat, jatuh tempo hari ini s/d 7 hari lagi (audit I8).
  const hariIni = hariIniWib();
  const isoTanggal = (t: Date) => t.toISOString().slice(0, 10);
  const segera = belumLunas.filter((t) => {
    const n = selisihHari(hariIni, isoTanggal(t.due_date));
    return t.status !== "overdue" && n >= 0 && n <= 7;
  });

  const bolehKelolaUang = kelolaUang(sesi.peran);
  const siapInvoice = await quotationSiapInvoice(sesi);

  const sisaTotal = daftar
    .filter((t) => t.status !== "cancelled" && t.status !== "paid")
    .reduce((jumlah, t) => jumlah.plus(d(t.grand_total).minus(d(t.paid_amount))), d(0));

  return (
    <Halaman>
      <KepalaHalaman
        ikon={ReceiptText}
        jumlah={dasar.length}
        judul="Invoice"
        keterangan="Invoice yang sudah terbit beserta sisa yang belum dibayar."
        aksi={<TombolBuatInvoice siap={siapInvoice} />}
      />

      <DrafTertunda pemakai={sesi.id} jenis="tagihan" kata="invoice" className="mb-5" />

      {/* Datang dari kartu Dashboard. Tanpa keterangan ini, daftar yang
          isinya lebih sedikit daripada biasanya terbaca sebagai dokumen
          yang hilang — dan tidak ada petunjuk bahwa ia sedang disaring,
          apalagi cara melepasnya. */}
      {saringPengakuan ? (
        <div className="mb-4 flex min-h-12 flex-wrap items-center gap-2.5 rounded-[12px] border border-info-garis bg-info-halus py-1.5 pr-2 pl-4 text-[0.9375rem] text-primary-strong">
          <Filter className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Dari Dashboard: <b className="font-semibold">{LABEL_SARING_PENGAKUAN[saringPengakuan]}</b> · {dasar.length} invoice
          </span>
          <Button variant="outline" size="sm" className="ml-auto" render={<Link href="/tagihan" />}>
            Tampilkan semua
          </Button>
        </div>
      ) : null}

      <PapanAngka className="mb-5">
        <KartuAngka
          label="Belum lunas"
          nilai={jumlahSisa(belumLunas)}
          keterangan={`${belumLunas.length} invoice masih bersisa`}
          menonjol
          href={belumLunas.length ? "/tagihan?status=belum-lunas&urut=tempo" : undefined}
        />
        <KartuAngka
          label="Lewat jatuh tempo"
          nilai={jumlahSisa(terlambat)}
          keterangan={terlambat.length ? `${terlambat.length} invoice perlu ditagih` : "Tidak ada yang terlambat"}
          nada={terlambat.length ? "perhatian" : "netral"}
          href={terlambat.length ? "/tagihan?status=overdue&urut=tempo" : undefined}
        />
        <KartuAngka label="Dibayar sebagian" nilai={jumlahSisa(per("partial"))} keterangan={`${per("partial").length} invoice · sisa`} />
        <KartuAngka
          label="Jatuh tempo 7 hari"
          nilai={jumlahSisa(segera)}
          keterangan={segera.length ? `${segera.length} invoice perlu diingatkan` : "Tidak ada minggu ini"}
          nada="info"
          href={segera.length ? "/tagihan?status=belum-lunas&urut=tempo" : undefined}
        />
      </PapanAngka>

      <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
        <SaringStatus pilihan={STATUS.map((x) => ({ ...x, jumlah: x.nilai === "belum-lunas" ? belumLunas.length : x.nilai ? per(x.nilai).length : dasar.length }))} />
        <div className="w-full sm:w-80">
          <Pencarian placeholder="Cari nomor, PO, customer, atau acara…" />
        </div>
      </div>

      <BingkaiTabel>
        {daftar.length === 0 ? (
          <KeadaanKosong
            judul={kunci || saring ? "Tidak ada yang cocok" : "Belum ada invoice"}
            keterangan={
              kunci || saring
                ? "Coba ubah kata kunci atau penyaring statusnya."
                : "Invoice biasanya dibuat dari quotation yang sudah disetujui."
            }
            aksi={
              kunci || saring ? undefined : (
                <TombolBuatInvoice siap={siapInvoice} ukuran="sm" />
              )
            }
          />
        ) : (
          // Pola tabel daftar (D-161): Customer kolom fleksibel (sisa ruang, nama boleh 2 baris, keterangan
          // terpotong rapi); kolom lain selebar isinya & tidak turun baris. Di layar sempit tabel digeser.
          <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="border-b">
                <ThUrut kolom="nomor" className="w-px">Nomor</ThUrut>
                <ThUrut kolom="customer" className="w-full">Customer</ThUrut>
                <ThUrut kolom="tempo" className="w-px">Jatuh tempo</ThUrut>
                <Th className="w-px">Status</Th>
                {/* Nilai & sisa satu kolom: nilai, garis progres bayar, lalu sisanya. */}
                <ThUrut kolom="sisa" kanan className="w-px">Nilai · sisa</ThUrut>
                <Th className="w-px"><span className="sr-only">Tindakan</span></Th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((t) => {
                const sisa = sisaDari(t);
                const lunas = t.status === "paid";
                return (
                  <tr key={t.id.toString()} className="border-b border-border-row last:border-0 hover:bg-muted/40">
                    <Td className="whitespace-nowrap">
                      <Link
                        href={`/tagihan/${t.id}`}
                        className="nomor-dokumen text-primary underline-offset-4 hover:underline"
                      >
                        {t.invoice_number}
                      </Link>
                      {/* Tanggal terbitnya ditaruh di bawah nomornya, bukan
                          sebagai kolom tersendiri: kolom Jatuh tempo justru
                          disembunyikan di layar sempit, dan tanggal invoice
                          adalah keterangan yang dicari bersama nomornya —
                          "invoice bulan lalu yang mana". */}
                      <span className="block text-xs text-muted-foreground">
                        {format(t.invoice_date, "d MMM yyyy", { locale: localeId })}
                      </span>
                    </Td>
                    <Td className="max-w-0">
                      <Link href={`/tagihan/${t.id}`} className="line-clamp-2 font-medium underline-offset-4 hover:text-primary hover:underline" title={t.customers.name}>
                        {t.customers.name}
                      </Link>
                      <BarisKontak
                        pic={namaPic(t.contact_person, t.customers.pic_name)}
                        acara={t.event_type}
                        tanggalAcara={ringkasTanggalAcaraPendek(tanggalAcaraDokumen(t.invoice_event_dates, t.event_date, t.event_days))}
                      />
                    </Td>
                    <Td className={`whitespace-nowrap ${t.status === "overdue" ? "font-medium text-tempo" : "text-muted-foreground"}`}>
                      {format(t.due_date, "d MMM yyyy", { locale: localeId })}
                      {t.status === "overdue" ? (
                        <span className="block text-xs">lewat {selisihHari(isoTanggal(t.due_date), hariIni)} hari</span>
                      ) : null}
                    </Td>
                    <Td className="whitespace-nowrap">
                      <StatusTagihan status={t.status} />
                    </Td>
                    <Td className="text-right whitespace-nowrap">
                      <span className="block font-mono whitespace-nowrap">{rupiah(t.grand_total)}</span>
                      {t.status !== "cancelled" ? (
                        <span className="mt-1.5 ml-auto block h-1 w-28 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                          <span
                            className={`block h-full rounded-full ${lunas ? "bg-lunas" : t.status === "overdue" ? "bg-tempo" : "bg-primary"}`}
                            style={{ width: `${Number(t.grand_total) > 0 ? Math.min(100, Math.round((Number(t.paid_amount) / Number(t.grand_total)) * 100)) : 0}%` }}
                          />
                        </span>
                      ) : null}
                      <span className={`mt-1 block text-xs whitespace-nowrap ${t.status === "overdue" ? "font-medium text-tempo" : "text-muted-foreground"}`}>
                        {lunas || t.status === "cancelled" ? "" : `sisa ${rupiah(sisa)}`}
                      </span>
                    </Td>
                    <Td className="text-right">
                      <AksiBaris
                        id={t.id.toString()}
                        nomor={t.invoice_number}
                        status={t.status}
                        sudahDibayar={Number(t.paid_amount) > 0}
                        bolehKelolaUang={bolehKelolaUang}
                      />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </BingkaiTabel>

      {daftar.length > 0 ? (
        <RingkasanTabel>
          {daftar.length} tagihan · sisa belum dibayar {rupiah(sisaTotal)}
        </RingkasanTabel>
      ) : null}
    </Halaman>
  );
}
