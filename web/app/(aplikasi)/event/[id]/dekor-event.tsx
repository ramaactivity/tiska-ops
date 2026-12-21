import type { Sesi } from "@/lib/auth";
import { namaTempat } from "@/lib/dapur-layar";
import { type AlatSaran, type BarisDekor, namaAcaraDekor, saranDekor, tautanChecklist, teksPoVendor } from "@/lib/dekor";
import { tanggalGrup } from "@/lib/pesan-grup";
import { bolehLihatBiaya, bolehUbahEvent } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { alamatPublik } from "@/lib/r2";
import { hariIniWib } from "@/lib/kalender";
import { WA_ADMIN } from "@/lib/hitung/ikut-menu-pesta";
import { rapikanNomorHp } from "@/lib/hitung/penagihan";
import { alatTersedia } from "@/lib/hitung/peralatan";
import { alatDipakaiLain } from "@/lib/stok-alat";

import { DenahEvent } from "./denah-event";
import { FormDekor, type PoVendor } from "./form-dekor";
import { FotoSetupEvent } from "./foto-setup-event";
import { MuatEvent } from "./muat-event";

const KATEGORI_VENDOR_DEKOR = ["dekorasi", "sewa_alat"];
// Alat milik Tiska yang lazim jadi bagian dekor/tata meja (kategori halaman Peralatan).
const KATEGORI_ALAT_DEKOR = ["Dekor & vas bunga", "Meja, taplak & runner", "Napkin & placemat", "Kursi", "Penghangat"];

const jamWib = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

const judulEvent = (e: { name: string | null; venue: string | null; customers: { name: string } }) => {
  const acara = namaAcaraDekor(e);
  const tempat = namaTempat(e.venue);
  return `${acara}${tempat ? ` @${tempat}` : ""}`;
};

/** Tab Dekor event (docs/29 M1, D-276): dekor per area, PO vendor, denah. Harga vendor disaring di server. */
export async function DekorEvent({ idEvent, sesi }: { idEvent: bigint; sesi: Sesi }) {
  const lihat = bolehLihatBiaya(sesi.peran);
  const ubah = bolehUbahEvent(sesi.peran);
  const [e, vendor, harga, alat] = await Promise.all([
    prisma.events.findUniqueOrThrow({
      where: { id: idEvent },
      select: {
        id: true,
        name: true,
        venue: true,
        status: true,
        first_date: true,
        decor_theme: true,
        decor_pickup_date: true,
        decor_pickup_time: true,
        crew_token: true,
        customers: { select: { name: true } },
        event_items: { orderBy: { sort: "asc" }, select: { item_name: true, qty: true, unit: true, contents: true } },
        event_kloters: { where: { program_id: null }, orderBy: [{ date: "asc" }, { depart_time: "asc" }], take: 1, select: { depart_time: true } },
        event_decor: { orderBy: { sort: "asc" } },
        event_floorplans: { orderBy: { id: "asc" } },
        event_setup_photos: { orderBy: { id: "asc" }, select: { id: true, area: true, file_key: true, uploaded_name: true } },
      },
    }),
    prisma.suppliers.findMany({
      where: { active: true, category: { in: KATEGORI_VENDOR_DEKOR } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, category: true, contact_name: true, phone: true, bank_account: true },
    }),
    prisma.supplier_items.findMany({ where: { active: true, suppliers: { active: true } }, orderBy: { name: "asc" }, select: { supplier_id: true, name: true, unit: true, price: true } }),
    prisma.equipment.findMany({
      where: { active: true, category: { in: KATEGORI_ALAT_DEKOR } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, unit: true, owned_qty: true, damaged_qty: true },
    }),
  ]);
  // Sisa stok alat milik di tanggal acara (M2): milik − rusak − dipakai event lain hari itu; null = belum dihitung.
  const dipakaiLain = await alatDipakaiLain(e.first_date, e.id);
  const stok = Object.fromEntries(alat.map((a) => [a.id.toString(), alatTersedia(a.owned_qty, a.damaged_qty, dipakaiLain.get(a.id.toString()) ?? 0)]));
  const cariAlat = (pola: RegExp): AlatSaran | undefined => {
    const a = alat.find((x) => pola.test(x.name));
    return a ? { id: a.id.toString(), nama: a.name, satuan: a.unit } : undefined;
  };

  const baris = e.event_decor.map((b) => ({
    id: b.id.toString(),
    area: b.area,
    nama: b.item_name,
    qty: Number(b.qty),
    satuan: b.unit,
    sumber: b.source as BarisDekor["sumber"],
    idVendor: b.supplier_id?.toString() ?? "",
    biaya: lihat && b.unit_cost !== null ? Number(b.unit_cost) : null,
    catatan: b.note ?? "",
    idAlat: b.equipment_id?.toString() ?? "",
  }));

  // PO per vendor × tanggal ambil: dekor event lain yang ambil di vendor & tanggal yang sama ikut satu PO.
  const po: PoVendor[] = [];
  if (lihat && e.decor_pickup_date) {
    // Nama pembuat PO dari profil Tim; nomor yang dihubungi vendor = WA resmi Tiska, bukan HP pribadi (Rama 21 Des, D-282).
    const profil = await prisma.employee_profiles.findUnique({ where: { user_id: BigInt(sesi.id) }, select: { nickname: true } });
    const pemesan = { nama: profil?.nickname || sesi.nama, hp: rapikanNomorHp(WA_ADMIN) };
    const idVendor = [...new Set(e.event_decor.flatMap((b) => (b.source === "vendor" && b.supplier_id ? [b.supplier_id] : [])))];
    for (const id of idVendor) {
      const v = vendor.find((x) => x.id === id);
      if (!v) continue;
      const lain = await prisma.events.findMany({
        where: { status: { not: "batal" }, decor_pickup_date: e.decor_pickup_date, event_decor: { some: { supplier_id: id, source: "vendor" } } },
        orderBy: [{ decor_pickup_time: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          venue: true,
          decor_theme: true,
          decor_pickup_time: true,
          customers: { select: { name: true } },
          event_decor: { where: { supplier_id: id, source: "vendor" }, orderBy: { sort: "asc" } },
        },
      });
      const tanggal = e.decor_pickup_date.toISOString().slice(0, 10);
      po.push({
        idVendor: id.toString(),
        vendor: v.name,
        hp: v.phone,
        jumlahEvent: lain.length,
        teks: teksPoVendor({
          pemesan,
          vendor: { nama: v.name, kontak: v.contact_name, rekening: v.bank_account, florist: v.category === "dekorasi" },
          tanggalOrder: tanggalGrup(hariIniWib()),
          tanggalAmbil: tanggalGrup(tanggal),
          events: lain.map((x) => ({
            judul: judulEvent(x),
            tema: x.decor_theme,
            jamAmbil: x.decor_pickup_time,
            baris: x.event_decor.map((b) => ({ area: b.area, nama: b.item_name, qty: Number(b.qty), satuan: b.unit, sumber: "vendor" as const, biaya: b.unit_cost === null ? null : Number(b.unit_cost), catatan: b.note ?? "" })),
          })),
        }),
      });
    }
  }

  const tanggalAcara = e.first_date?.toISOString().slice(0, 10) ?? "";
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <FormDekor
        // Simpan membuat ulang baris (id baru): pasang ulang form dari data server supaya id & status "belum disimpan" ikut segar.
        key={`${e.decor_theme}|${e.decor_pickup_date?.getTime()}|${e.decor_pickup_time}|${baris.map((b) => b.id).join()}`}
        idEvent={e.id.toString()}
        bolehUbah={ubah && e.status !== "batal"}
        lihatBiaya={lihat}
        awal={{
          tema: e.decor_theme ?? "",
          ambilTanggal: e.decor_pickup_date?.toISOString().slice(0, 10) ?? "",
          ambilJam: e.decor_pickup_time ?? "",
          baris,
        }}
        bawaanAmbil={{ tanggal: tanggalAcara, jam: e.event_kloters[0]?.depart_time ?? "05.00" }}
        saran={saranDekor(
          e.event_items.map((i) => ({ nama: i.item_name, qty: Number(i.qty), satuan: i.unit, isi: i.contents })),
          { meja: cariAlat(/^(set )?meja round table/i), kursi: cariAlat(/futura/i), napkin: cariAlat(/^napkin/i), stall: cariAlat(/^(set )?meja (gubukan|stall)/i) },
        )}
        vendor={vendor.map((v) => ({ id: v.id.toString(), nama: v.name, sewa: v.category === "sewa_alat" }))}
        stok={stok}
        katalog={[
          ...harga.map((h) => ({
            nama: h.name,
            satuan: h.unit,
            idVendor: h.supplier_id.toString(),
            vendor: vendor.find((v) => v.id === h.supplier_id)?.name ?? "",
            biaya: lihat && h.price !== null ? Number(h.price) : null,
            idAlat: "",
          })),
          ...alat.map((a) => ({ nama: a.name, satuan: a.unit, idVendor: "", vendor: "", biaya: null, idAlat: a.id.toString() })),
        ]}
        po={po}
      />
      {e.crew_token && e.event_decor.length ? (
        <MuatEvent
          acara={namaAcaraDekor(e)}
          tautan={tautanChecklist(e.crew_token)}
          baris={e.event_decor.map((b) => ({
            id: b.id.toString(),
            nama: b.item_name,
            qty: Number(b.qty),
            satuan: b.unit,
            sumber: b.source as BarisDekor["sumber"],
            dibawa: b.qty_loaded === null ? null : Number(b.qty_loaded),
            dimuat: b.loaded_at ? `${b.loaded_by ?? "?"} · ${jamWib.format(b.loaded_at)}` : null,
            pulang: b.returned_at ? `${b.returned_by ?? "?"} · ${jamWib.format(b.returned_at)}` : null,
            rusak: Number(b.qty_damaged),
            hilang: Number(b.qty_lost),
            foto: (Array.isArray(b.return_photos) ? (b.return_photos as string[]) : []).map(alamatPublik),
          }))}
        />
      ) : null}
      {e.event_decor.length || e.event_setup_photos.length ? (
        <FotoSetupEvent
          idEvent={e.id.toString()}
          bolehUbah={ubah && e.status !== "batal"}
          area={[...new Set(e.event_decor.map((b) => b.area))]}
          foto={e.event_setup_photos.map((f) => ({ id: f.id.toString(), area: f.area, url: alamatPublik(f.file_key), oleh: f.uploaded_name }))}
        />
      ) : null}
      <DenahEvent
        idEvent={e.id.toString()}
        bolehUbah={ubah && e.status !== "batal"}
        denah={e.event_floorplans.map((d) => ({ id: d.id.toString(), nama: d.file_name, tipe: d.mime, url: alamatPublik(d.file_key) }))}
      />
    </div>
  );
}
