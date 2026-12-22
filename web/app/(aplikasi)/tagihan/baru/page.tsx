import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { FormDokumen, SlotAksiDokumen, type IsiAwal } from "@/components/form-dokumen";
import { pakaiLagi, tanggalKosong } from "@/lib/bentuk-form";
import { Halaman, KepalaHalaman } from "@/components/halaman";
import { jatuhTempoBawaan } from "@/lib/hitung/termin";
import { bacaPengaturanBisnis } from "@/lib/pengaturan";
import { kopPratinjau } from "@/lib/isi-dokumen";
import { pilihanAlat, pilihanMenu, pilihanPaket, pilihanSyarat, riwayatHargaBaris } from "@/lib/pilihan-builder";
import { banyakBagian, terminSaja } from "@/lib/syarat";
import { prisma } from "@/lib/prisma";
import { quotationSiapInvoice } from "@/lib/quotation-siap";
import { hanyaMiliknya, wajibIzin } from "@/lib/rbac";
import { penandatanganAktif } from "@/lib/penandatangan";

import { hariIni, isiAwalTagihan, ISTILAH_TAGIHAN, pilihanForm, SERTA_FORM_TAGIHAN } from "../data";
import { tanggalAcaraUntukFormulir, tanggalUntukInput } from "@/lib/pilihan";
import { simpanTagihan } from "../simpan";

export const metadata: Metadata = { title: "Invoice baru" };
export const dynamic = "force-dynamic";

export default async function HalamanTagihanBaru({ searchParams }: PageProps<"/tagihan/baru">) {
  const sesi = await wajibIzin("tagihan");

  const { dari, salin, tambahan, pelanggan: idPelanggan } = await searchParams;
  const idPenawaran = typeof dari === "string" ? dari : "";
  // "Pakai lagi" (D-202): invoice lama sebagai titik awal pesanan berulang.
  const idSalin = typeof salin === "string" && /^\d+$/.test(salin) ? salin : "";
  // Tagihan tambahan sesudah lunas (D-257, pola Tetra): invoice baru, invoice lunas & nota lunasnya tidak diubah.
  const idTambahan = typeof tambahan === "string" && /^\d+$/.test(tambahan) ? tambahan : "";

  const [{ pelanggan, saran }, pengaturan] = await Promise.all([
    pilihanForm(),
    prisma.company_settings.findUnique({
      where: { id: BigInt(1) },
      select: { payment_terms_default: true },
    }),
  ]);

  const [penandatangan, bisnis, kop, paket, menu, hargaJual, alat, syarat] = await Promise.all([
    penandatanganAktif(),
    bacaPengaturanBisnis(),
    kopPratinjau("Invoice"),
    pilihanPaket(),
    pilihanMenu(),
    riwayatHargaBaris(),
    pilihanAlat(),
    pilihanSyarat(),
  ]);
  /** S&K quotation asal (hasil kesepakatan) — sumber versi lengkap di invoice (D-284). */
  let syaratQuo: string | null = null;

  // Dari halaman customer: customer & kontaknya langsung terisi.
  const pAwal = typeof idPelanggan === "string" ? pelanggan.find((x) => x.id === idPelanggan) : undefined;
  const kosong: IsiAwal = {
    customer_id: pAwal?.id ?? "",
    contact_person: pAwal?.contact_person ?? "",
    contact_phone: pAwal?.phone ?? "",
    contact_cc_name: "",
    contact_cc_phone: "",
    tanggal: hariIni(),
    tanggal_akhir: hariIni(14),
    event_dates: [],
    event_type: "",
    event_time: "",
    guest_count: "",
    fnb_planner: "",
    venue: "",
    order_type: "",
    notes: "",
    catatan_dapur: "",
    service_charge_percent: "",
    service_charge_minimum: "",
    service_charge_flat: "",
    service_charge_label: "",
    delivery_amount: "",
    biaya_tambahan: [],
    // PBJT selalu kena; dimatikan manual hanya bila klien nego (D-022).
    pb1_enabled: true,
    pb1_percent: String(bisnis.pbjt_pct),
    ppn_percent: String(bisnis.ppn_pct),
    signatory_id: penandatangan[0]?.id ?? "",
    po_reference: "",
    show_payment_terms: Boolean(pengaturan?.payment_terms_default),
    payment_terms: pengaturan?.payment_terms_default ?? "",
    items: [],
  };

  let isiAwal = kosong;
  let asal: { nomor: string } | null = null;
  let salinan: string | null = null;
  let tambahanDari: string | null = null;

  if (idSalin && !idPenawaran) {
    const t = await prisma.invoices.findFirst({ where: { id: BigInt(idSalin), ...hanyaMiliknya(sesi) }, include: SERTA_FORM_TAGIHAN });
    if (!t) redirect("/tagihan/baru");
    salinan = t.invoice_number;
    isiAwal = pakaiLagi(isiAwalTagihan(t, bisnis.ppn_pct, penandatangan[0]?.id), kosong.tanggal, kosong.tanggal_akhir);
  }

  if (idTambahan && !idSalin && !idPenawaran) {
    const t = await prisma.invoices.findFirst({ where: { id: BigInt(idTambahan), ...hanyaMiliknya(sesi) }, include: SERTA_FORM_TAGIHAN });
    if (!t) redirect("/tagihan/baru");
    tambahanDari = t.invoice_number;
    // Customer, kontak, data acara, PO, pajak, dan S&K ikut; rincian & biaya dikosongkan — yang ditagih hanya tambahannya.
    isiAwal = {
      ...isiAwalTagihan(t, bisnis.ppn_pct, penandatangan[0]?.id),
      tanggal: kosong.tanggal,
      tanggal_akhir: kosong.tanggal_akhir,
      items: [],
      biaya_tambahan: [],
      delivery_amount: "",
      service_charge_flat: "",
      catatan_dapur: "",
      notes: `Tagihan tambahan untuk ${t.invoice_number}.`,
    };
  }

  if (idPenawaran) {
    const p = await prisma.quotations.findFirst({
      where: { id: BigInt(idPenawaran), ...hanyaMiliknya(sesi) },
      include: {
        invoices: { take: 1, select: { id: true } },
        quotation_charges: { orderBy: { id: "asc" } },
        quotation_event_dates: { orderBy: { event_date: "asc" } },
        quotation_items: {
          where: { parent_id: null },
          orderBy: { id: "asc" },
          include: {
            other_quotation_items: { orderBy: { id: "asc" },
              select: { item_name: true, unit: true, day: true, qty: true, pax: true, price: true, menu_id: true, swapped_from_menu_id: true, note: true },
             },
          },
        },
      },
    });

    if (!p) redirect("/tagihan/baru");

    // Satu penawaran hanya boleh menurunkan satu tagihan. Tanpa penjagaan ini,
    // menekan tombol dua kali menghasilkan tagihan ganda ke pelanggan yang sama.
    if (p.invoices[0]) redirect(`/tagihan/${p.invoices[0].id}?sudah_ada=1`);

    asal = { nomor: p.quotation_number };
    syaratQuo = p.payment_terms?.trim() || null;
    const acaraQuo = tanggalAcaraUntukFormulir(p.quotation_event_dates, p.event_date, p.event_days);

    isiAwal = {
      ...kosong,
      customer_id: p.customer_id.toString(),
      contact_person: p.contact_person ?? "",
      contact_phone: p.contact_phone ?? "",
      contact_cc_name: p.contact_cc_name ?? "",
      contact_cc_phone: p.contact_cc_phone ?? "",
      event_dates: acaraQuo.map((s) => tanggalKosong(s)),
      // Jatuh tempo mengikuti termin pelunasan (H-n acara), bukan selalu +14 hari (audit I1).
      tanggal_akhir: jatuhTempoBawaan(kosong.tanggal, [...acaraQuo].sort()[0], bisnis.termin.pelunasan_hari_sebelum_acara),
      event_type: p.event_type ?? "",
      event_category: p.event_category ?? "",
      event_time: p.event_time ?? "",
      depart_time: p.depart_time ?? "",
      guest_count: p.guest_count?.toString() ?? "",
      fnb_planner: p.fnb_planner ?? "",
      venue: p.venue ?? "",
      order_type: (p.order_type ?? "") as "" | "event" | "retail",
      // Catatan untuk klien ikut pindah; asal quotation sudah tampil di
      // detail invoice, tidak perlu ikut tercetak (audit K3).
      notes: p.notes ?? "",
      catatan_dapur: p.kitchen_notes ?? "",
      // Kosong sampai nomor PO customer datang: nomor quotation yang dulu diisi
      // di sini tercetak sebagai "Referensi PO" — fakta keliru (D-252).
      po_reference: "",
      delivery_amount: Number(p.delivery_amount) > 0 ? Number(p.delivery_amount).toString() : "",
      // Biaya tambahan ikut pindah. Tagihan yang kehilangan baris ini akan
      // menagih lebih kecil dari penawaran yang sudah disetujui customer.
      biaya_tambahan: p.quotation_charges.map((b) => ({
        kunci: `qc${b.id}`,
        label: b.label,
        amount: Number(b.amount).toLocaleString("id-ID"),
      })),
      service_charge_percent: p.service_charge_percent
        ? Number(p.service_charge_percent).toString()
        : "",
      service_charge_minimum: p.service_charge_minimum ? Number(p.service_charge_minimum).toLocaleString("id-ID") : "",
      service_charge_flat: p.service_charge_flat ? Number(p.service_charge_flat).toLocaleString("id-ID") : "",
      service_charge_label: p.service_charge_label ?? "",
      pb1_enabled: p.pb1_enabled,
      pb1_percent: p.pb1_percent ? Number(p.pb1_percent).toString() : "10",
      ppn_percent: p.ppn_percent ? Number(p.ppn_percent).toString() : String(bisnis.ppn_pct),
      signatory_id: p.signatory_id?.toString() ?? penandatangan[0]?.id ?? "",
      show_payment_terms: p.show_payment_terms,
      // S&K hasil kesepakatan di quotation dipakai dulu; S&K invoice standar
      // tinggal satu ketukan (syaratCadangan) — D-252.
      // Invoice cukup Termin Pembayaran dari S&K quotation (D-284); versi lengkap lewat centang di form.
      payment_terms: syaratQuo ? (terminSaja(syaratQuo) ?? syaratQuo) : (pengaturan?.payment_terms_default ?? ""),
      items: p.quotation_items.map((b) => ({
        kunci: `q${b.id}`,
        product_id: b.product_id?.toString() ?? "",
        package_id: b.package_id?.toString() ?? "",
        menu_id: b.menu_id?.toString() ?? "",
        day: Number(b.day).toString(),
        item_name: b.item_name,
        unit: b.unit ?? "",
        qty: Number(b.qty).toLocaleString("id-ID"),
        pax: b.pax === null ? "" : String(b.pax),
        price: Number(b.price).toLocaleString("id-ID"),
        is_compliment: b.is_compliment,
        catatan: b.note ?? "",
        jenis: b.kind === "alat" ? "alat" : undefined,
        equipment_id: b.equipment_id?.toString(),
        charge_service: b.charge_service,
            charge_pb1: b.charge_pb1,
            charge_ppn: b.charge_ppn,
            sesi_tanggal: b.session_date ? tanggalUntukInput(b.session_date) : undefined,
            sesi_jenis: b.session_label ?? undefined,
            sesi_jam: b.session_time ?? undefined,
        children: b.other_quotation_items.map((a, i) => ({
          kunci: `q${b.id}-${i}`,
          item_name: a.item_name,
          unit: a.unit ?? "",
          // Sama dengan induknya berarti DIBIARKAN KOSONG, supaya tetap
          // mewarisi. Menampilkannya sebagai angka membuat orang mengira
          // ia terpisah dari induknya.
          day: Number(a.day) === Number(b.day) ? "" : Number(a.day).toString(),
          qty: a.qty && Number(a.qty) > 0 ? Number(a.qty).toLocaleString("id-ID") : "",
          pax: a.pax === null ? "" : String(a.pax),
          price: a.price && Number(a.price) > 0 ? Number(a.price).toString() : "",
          menu_id: a.menu_id?.toString(),
          swapped_from_menu_id: a.swapped_from_menu_id?.toString(),
          catatan: a.note ?? "",
        })),
      })),
    };
  }


  return (
    <Halaman>
      <KepalaHalaman
        ikon={ReceiptText}
        judul="Invoice baru"
        keterangan={
          asal
            ? `Seluruh rincian disalin dari penawaran ${asal.nomor}. Periksa tanggal jatuh temponya sebelum menyimpan.`
            : salinan
              ? `Isi disalin dari ${salinan} — tanggal, tanggal acara, dan nomor PO dikosongkan. Periksa jumlah & harganya.`
              : tambahanDari
                ? `Tagihan tambahan untuk ${tambahanDari} yang sudah lunas — customer & data acara sudah terisi, tinggal isi rincian tambahannya.`
                : "Nomor invoice dibuat otomatis setelah disimpan."
        }
        aksi={<SlotAksiDokumen />}
      />

      <FormDokumen
        kop={kop}
        paket={paket}
        menu={menu}
        hargaJual={hargaJual}
        alat={alat}
        pakaiReferensiPo
        hariPelunasan={bisnis.termin.pelunasan_hari_sebelum_acara}
        referensiPoContoh={asal ? `Mis. nomor PO customer (quotation: ${asal.nomor})` : undefined}
        quotationTerbuka={asal || salinan || tambahanDari ? [] : await quotationSiapInvoice(sesi)}
        syaratCadangan={asal && pengaturan?.payment_terms_default ? { label: "Pakai S&K invoice standar", teks: pengaturan.payment_terms_default } : undefined}
        syarat={syarat}
        syaratInvoice={{ lengkap: syaratQuo && banyakBagian(syaratQuo) > 1 ? syaratQuo : null, termin: pengaturan?.payment_terms_default ?? "" }}
        aksi={simpanTagihan}
        istilah={ISTILAH_TAGIHAN}
        pelanggan={pelanggan}
        saran={saran}
        penandatangan={penandatangan}
        isiAwal={isiAwal}
        medanTambahan={idPenawaran ? { dari_penawaran: idPenawaran } : undefined}
      />
    </Halaman>
  );
}
