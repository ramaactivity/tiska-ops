"use client";

import { Flower2, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { denganDraf, useDraf, useIsian } from "@/components/draf-form";
import { InputSaran } from "@/components/input-saran";
import { IsianRupiah } from "@/components/isian-rupiah";
import { PilihDropdown } from "@/components/pilih-dropdown";
import { PilihJam } from "@/components/pilih-jam";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { PilihanChip } from "@/components/pilihan-chip";
import { TeksWa } from "@/components/pratinjau-wa";
import { SalinTeks } from "@/components/salin-teks";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { bukaHasil } from "@/lib/aksi";
import { AREA_DEKOR, type BarisDekor, cekStokAlat, type DekorLain, perArea, SUMBER_DEKOR, type SaranDekor, type SumberDekor } from "@/lib/dekor";

import { simpanDekor } from "./aksi-dekor";
import { DekorLainDialog } from "./dekor-lain";
import { JUDUL, KARTU } from "./gaya";

/** idAlat = alat di halaman Peralatan (baris Milik Tiska) → stoknya dicek; "" = tidak tertaut. */
type Baris = Omit<BarisDekor, "biaya"> & { kunci: string; id: string; idVendor: string; biaya: number | null; idAlat: string };
type Katalog = { nama: string; satuan: string; idVendor: string; vendor: string; biaya: number | null; idAlat: string };
export type PoVendor = { idVendor: string; vendor: string; hp: string | null; jumlahEvent: number; teks: string };

const PILIHAN_SUMBER = Object.entries(SUMBER_DEKOR).map(([nilai, label]) => ({ nilai, label }));
const rupiah = (n: number) => `Rp${new Intl.NumberFormat("id-ID").format(n)}`;
const kunciBaru = () => crypto.randomUUID();
/** Untuk deteksi perubahan: kunci React tidak ikut (JSON membuang nilai undefined). */
const bersih = (b: Baris[]) => b.map((x) => ({ ...x, kunci: undefined }));

/** Dekor & perlengkapan per area (docs/29 M1). Harga vendor hanya dikirim ke peran yang boleh melihat biaya. */
function FormDekorIsi({
  idEvent,
  bolehUbah,
  lihatBiaya,
  awal,
  bawaanAmbil,
  saran,
  vendor,
  stok,
  katalog,
  po,
}: {
  idEvent: string;
  bolehUbah: boolean;
  lihatBiaya: boolean;
  awal: { tema: string; ambilTanggal: string; ambilJam: string; baris: Omit<Baris, "kunci">[] };
  bawaanAmbil: { tanggal: string; jam: string };
  saran: SaranDekor[];
  /** sewa = vendor sewa alat (dipilih otomatis untuk "Sewa kekurangan"). */
  vendor: { id: string; nama: string; sewa: boolean }[];
  /** Sisa stok alat milik di tanggal acara per id alat; null = belum dihitung di Peralatan. */
  stok: Record<string, number | null>;
  katalog: Katalog[];
  po: PoVendor[];
}) {
  const router = useRouter();
  const [tema, setTema] = useIsian("tema", awal.tema);
  const [ambilTanggal, setAmbilTanggal] = useIsian("ambilTanggal", awal.ambilTanggal);
  const [ambilJam, setAmbilJam] = useIsian("ambilJam", awal.ambilJam);
  const [baris, setBaris] = useIsian<Baris[]>("baris", () => awal.baris.map((b) => ({ ...b, kunci: kunciBaru() })));
  const [menyimpan, mulai] = useTransition();
  const draf = useDraf();
  const [bukaLain, setBukaLain] = useState(false);

  const diubah =
    tema !== awal.tema || ambilTanggal !== awal.ambilTanggal || ambilJam !== awal.ambilJam || JSON.stringify(bersih(baris)) !== JSON.stringify(awal.baris);
  const area = perArea(baris);
  const stokAlat = cekStokAlat(baris, stok);
  const totalVendor = baris.reduce((t, b) => t + (b.sumber === "vendor" ? (b.biaya ?? 0) * b.qty : 0), 0);
  const adaVendor = baris.some((b) => b.sumber === "vendor");
  const namaKatalog = useMemo(() => [...new Set(katalog.map((k) => k.nama))], [katalog]);
  const opsiVendor = [{ opsi: vendor.map((v) => ({ id: v.id, label: v.nama })) }];

  // Baris baru & dekor standar bawaannya vendor dekor (florist), bukan vendor sewa alat.
  const vendorBawaan = (vendor.find((v) => !v.sewa) ?? vendor[0])?.id ?? "";
  const ubahBaris = (kunci: string, isi: Partial<Baris>) => setBaris((x) => x.map((b) => (b.kunci === kunci ? { ...b, ...isi } : b)));
  const barisBaru = (areaNya: string, isi: Partial<Baris> = {}): Baris => ({
    kunci: kunciBaru(),
    id: "",
    area: areaNya,
    nama: "",
    qty: 1,
    satuan: "set",
    sumber: "vendor",
    idVendor: vendorBawaan,
    biaya: null,
    catatan: "",
    idAlat: "",
    ...isi,
  });

  /** Nama dipilih dari katalog → vendor, satuan, dan harga (bila belum diisi) ikut. */
  function gantiNama(b: Baris, nama: string) {
    const k = katalog.find((x) => x.nama.toLowerCase() === nama.trim().toLowerCase() && (!b.idVendor || !x.idVendor || x.idVendor === b.idVendor)) ?? katalog.find((x) => x.nama.toLowerCase() === nama.trim().toLowerCase());
    if (!k) return ubahBaris(b.kunci, { nama, idAlat: "" });
    ubahBaris(b.kunci, {
      nama: k.nama,
      satuan: k.satuan,
      idAlat: k.idAlat,
      ...(k.idVendor ? { sumber: "vendor" as const, idVendor: k.idVendor, biaya: b.biaya ?? k.biaya } : { sumber: "milik" as const, idVendor: "", biaya: null }),
    });
  }

  /** Stok alat milik kurang → sebagian (atau seluruh) baris pindah jadi sewaan vendor sewa alat. */
  function sewaKekurangan(b: Baris, kurang: number) {
    const pindah = Math.min(kurang, b.qty);
    const idVendor = vendor.find((v) => v.sewa)?.id ?? "";
    const k = katalog.find((c) => c.idVendor === idVendor && c.nama.toLowerCase() === b.nama.toLowerCase());
    const sewa = barisBaru(b.area, { nama: b.nama, qty: pindah, satuan: b.satuan, idVendor, biaya: k?.biaya ?? null, catatan: "Sewa kekurangan stok" });
    setBaris((x) => x.flatMap((y) => (y.kunci !== b.kunci ? [y] : pindah >= y.qty ? [sewa] : [{ ...y, qty: y.qty - pindah }, sewa])));
  }

  function isiStandar() {
    setBaris((x) => [
      ...x,
      ...saran.map((s) => {
        if (s.sumber === "milik") return barisBaru(s.area, { ...s, idVendor: "", idAlat: s.idAlat ?? "" });
        const k = katalog.find((c) => c.nama === s.nama && c.idVendor);
        return barisBaru(s.area, { ...s, idVendor: k?.idVendor ?? vendorBawaan, biaya: k?.biaya ?? null, idAlat: "" });
      }),
    ]);
    if (!ambilTanggal && bawaanAmbil.tanggal) setAmbilTanggal(bawaanAmbil.tanggal);
    if (!ambilJam) setAmbilJam(bawaanAmbil.jam);
  }

  /** Dekor event lain disalin ke form (belum tersimpan). Harga vendor memakai daftar harga terbaru bila ada. */
  function pakaiDekor(d: DekorLain) {
    const aktif = new Set(vendor.map((v) => v.id));
    setBaris(
      d.baris.map((b) => {
        const idVendor = b.sumber === "vendor" ? (aktif.has(b.idVendor) ? b.idVendor : vendorBawaan) : "";
        const k = idVendor ? katalog.find((c) => c.idVendor === idVendor && c.nama.toLowerCase() === b.nama.toLowerCase()) : undefined;
        return barisBaru(b.area, { nama: b.nama, qty: b.qty, satuan: b.satuan, sumber: b.sumber, idVendor, biaya: k?.biaya ?? b.biaya, catatan: b.catatan, idAlat: b.idAlat });
      }),
    );
    if (d.tema) setTema(d.tema);
    if (!ambilTanggal && bawaanAmbil.tanggal) setAmbilTanggal(bawaanAmbil.tanggal);
    if (!ambilJam) setAmbilJam(bawaanAmbil.jam);
    toast.success(`Dekor ${d.pemesan} disalin. Cek jumlahnya, lalu Simpan dekor.`);
  }

  function tambahArea() {
    const pakai = new Set(baris.map((b) => b.area));
    setBaris((x) => [...x, barisBaru(AREA_DEKOR.find((a) => !pakai.has(a)) ?? "")]);
  }

  function simpan() {
    const kosong = baris.find((b) => !b.nama.trim());
    if (kosong) return void toast.error("Ada barang dekor yang namanya masih kosong.");
    mulai(async () => {
      try {
        bukaHasil(
          await simpanDekor(idEvent, {
            tema,
            ambilTanggal,
            ambilJam,
            baris: baris.map((b) => ({
              id: b.id,
              area: b.area,
              nama: b.nama,
              qty: b.qty,
              satuan: b.satuan || "set",
              sumber: b.sumber,
              idVendor: b.sumber === "vendor" ? b.idVendor : "",
              biaya: lihatBiaya && b.sumber === "vendor" ? b.biaya : null,
              catatan: b.catatan,
              idAlat: b.sumber === "milik" ? b.idAlat : "",
            })),
          }),
        );
        draf.selesai();
        toast.success("Dekor tersimpan.");
        router.refresh();
      } catch (e) {
        toast.error(draf.tangkap(e, "Dekor gagal disimpan."));
      }
    });
  }

  return (
    <>
      <section className={KARTU}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className={JUDUL}>Dekor &amp; perlengkapan</h2>
            <p className="pt-1 text-sm text-muted-foreground">Bunga, taplak, kursi, meja, dan perlengkapan lain per area. Barang milik Tiska dicek stoknya di tanggal acara. Ikut di pesan Loading untuk tim, tanpa harga.</p>
          </div>
          {bolehUbah && baris.length ? (
            <div className="flex flex-wrap gap-2">
              <DekorLainDialog idEvent={idEvent} buka={bukaLain} onBuka={setBukaLain} adaIsi kecil onPakai={pakaiDekor} />
              {saran.length ? (
                <Button variant="outline" size="sm" className="rounded-full pointer-coarse:h-11" onClick={isiStandar}>
                  <Sparkles className="size-4" /> Tambah dekor standar
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="grid gap-4 pt-5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Tema / warna bunga
            <Input value={tema} onChange={(e) => setTema(e.target.value)} placeholder="mis. Putih-Hijau-Kuning, atau BEBAS" disabled={!bolehUbah} maxLength={120} />
          </label>
          <div className="flex flex-col gap-1.5 text-sm font-medium">
            Diambil dari vendor
            <PilihTanggal value={ambilTanggal} onChange={(v) => setAmbilTanggal(v ?? "")} disabled={!bolehUbah} />
          </div>
          <div className="flex flex-col gap-1.5 text-sm font-medium">
            Jam ambil
            {bolehUbah ? <PilihJam value={ambilJam} onChange={setAmbilJam} /> : <p className="flex h-10 items-center font-normal">{ambilJam || "—"}</p>}
          </div>
        </div>

        {!baris.length ? (
          <div className="mt-6 flex flex-col items-start gap-3 rounded-[16px] border border-dashed p-5">
            <Flower2 className="size-6 text-primary" />
            {saran.length ? (
              <>
                <p className="text-sm">
                  Dari pesanan ini: <span className="font-medium">{saran.map((s) => `${s.nama} ${s.qty} ${s.satuan}`).join(" · ")}</span>
                </p>
                {bolehUbah ? (
                  <div className="flex flex-wrap gap-2">
                    <Button className="rounded-full pointer-coarse:h-11" onClick={isiStandar}>
                      <Sparkles className="size-4" /> Isi dekor standar
                    </Button>
                    <DekorLainDialog idEvent={idEvent} buka={bukaLain} onBuka={setBukaLain} adaIsi={false} onPakai={pakaiDekor} />
                    <Button variant="outline" className="rounded-full pointer-coarse:h-11" onClick={tambahArea}>
                      <Plus className="size-4" /> Isi sendiri
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Belum ada dekor untuk event ini.</p>
                {bolehUbah ? (
                  <div className="flex flex-wrap gap-2">
                    <DekorLainDialog idEvent={idEvent} buka={bukaLain} onBuka={setBukaLain} adaIsi={false} onPakai={pakaiDekor} />
                    <Button variant="outline" className="rounded-full pointer-coarse:h-11" onClick={tambahArea}>
                      <Plus className="size-4" /> Tambah area dekor
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-5 pt-6">
            {area.map((a) => (
              <div key={a.area || "-"} className="rounded-[16px] border bg-muted/25 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center gap-2 pb-3">
                  {bolehUbah ? (
                    <div className="min-w-0 flex-1 sm:max-w-xs">
                      <InputSaran
                        aria-label="Nama area"
                        value={a.area}
                        onChange={(v) => setBaris((x) => x.map((b) => (b.area === a.area ? { ...b, area: v } : b)))}
                        saran={AREA_DEKOR}
                        placeholder="Nama area, mis. Area VIP"
                        className="h-10 bg-card font-semibold"
                      />
                    </div>
                  ) : (
                    <h3 className="font-semibold">{a.area || "Tanpa area"}</h3>
                  )}
                  <span className="text-sm text-muted-foreground">{a.baris.length} barang</span>
                </div>
                <ul className="flex flex-col gap-2">
                  {a.baris.map((b) => (
                    <li key={b.kunci} className="grid gap-2.5 rounded-[14px] border bg-card p-3 lg:grid-cols-[minmax(0,1.8fr)_6.5rem_minmax(0,1.8fr)_auto] lg:items-start">
                      {bolehUbah ? (
                        <>
                          <div className="flex flex-col gap-1.5">
                            <InputSaran aria-label="Barang" value={b.nama} onChange={(v) => gantiNama(b, v)} saran={namaKatalog} placeholder="Barang, mis. Bunga sudut Gawangan" />
                            <Input aria-label="Catatan" value={b.catatan} onChange={(e) => ubahBaris(b.kunci, { catatan: e.target.value })} placeholder="Catatan (opsional)" className="h-9 text-sm" maxLength={255} />
                          </div>
                          <div className="flex gap-1.5">
                            <Input
                              aria-label="Jumlah"
                              inputMode="decimal"
                              value={String(b.qty).replace(".", ",")}
                              onChange={(e) => {
                                const n = Number(e.target.value.replace(",", ".").replace(/[^\d.]/g, ""));
                                ubahBaris(b.kunci, { qty: Number.isFinite(n) && n > 0 ? n : 1 });
                              }}
                              className="w-14 text-center tabular-nums"
                            />
                            <Input aria-label="Satuan" value={b.satuan} onChange={(e) => ubahBaris(b.kunci, { satuan: e.target.value })} className="w-16 px-2" maxLength={20} />
                          </div>
                          <div className="flex flex-col gap-2">
                            <PilihanChip pilihan={PILIHAN_SUMBER} nilai={b.sumber} onPilih={(v) => ubahBaris(b.kunci, { sumber: v as SumberDekor })} label="Sumber" kecil />
                            {b.sumber === "vendor" ? (
                              <div className="flex flex-wrap gap-1.5">
                                <PilihDropdown nilai={b.idVendor} kelompok={opsiVendor} onPilih={(v) => ubahBaris(b.kunci, { idVendor: v })} placeholder="Pilih vendor" className="min-w-0 flex-1" />
                                {lihatBiaya ? (
                                  <IsianRupiah
                                    aria-label="Harga vendor per satuan"
                                    value={b.biaya === null ? "" : String(b.biaya)}
                                    onChange={(t) => ubahBaris(b.kunci, { biaya: t === "" ? null : Number(t) })}
                                    placeholder="Harga/satuan"
                                    className="w-32 lg:w-28"
                                  />
                                ) : null}
                              </div>
                            ) : null}
                            {b.sumber === "milik" ? <InfoStok b={b} stok={stokAlat.get(b.idAlat)} onSewa={sewaKekurangan} /> : null}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus ${b.nama || "baris"}`}
                            className="size-9 justify-self-end text-muted-foreground pointer-coarse:size-11"
                            onClick={() => setBaris((x) => x.filter((y) => y.kunci !== b.kunci))}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      ) : (
                        <p className="text-sm lg:col-span-4">
                          <span className="font-medium">{b.nama}</span> = {String(b.qty).replace(".", ",")} {b.satuan}
                          <span className="text-muted-foreground">
                            {" "}
                            · {SUMBER_DEKOR[b.sumber]}
                            {b.sumber === "vendor" && b.idVendor ? ` ${vendor.find((v) => v.id === b.idVendor)?.nama ?? ""}` : ""}
                            {lihatBiaya && b.biaya !== null ? ` · ${rupiah(b.biaya)}` : ""}
                            {b.catatan ? ` · ${b.catatan}` : ""}
                          </span>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {bolehUbah ? (
                  <Button variant="ghost" size="sm" className="mt-2 rounded-full pointer-coarse:h-11" onClick={() => setBaris((x) => [...x, barisBaru(a.area)])}>
                    <Plus className="size-4" /> Tambah barang di {a.area || "area ini"}
                  </Button>
                ) : null}
              </div>
            ))}
            {bolehUbah ? (
              <Button variant="outline" className="self-start rounded-full pointer-coarse:h-11" onClick={tambahArea}>
                <Plus className="size-4" /> Tambah area
              </Button>
            ) : null}
          </div>
        )}

        {lihatBiaya && adaVendor ? (
          <p className="pt-5 text-sm">
            Biaya vendor dekor: <span className="font-semibold tabular-nums">{rupiah(totalVendor)}</span>
            <span className="text-muted-foreground"> · hanya terlihat oleh owner, admin, dan finance</span>
          </p>
        ) : null}
        {bolehUbah && (diubah || menyimpan) ? (
          <div className="sticky bottom-3 z-10 mt-5 flex flex-wrap items-center justify-end gap-3 rounded-[16px] border bg-card/95 p-3 shadow-[0_12px_32px_-16px_rgba(31,42,92,0.35)] backdrop-blur">
            <span className="mr-auto text-sm text-muted-foreground">Ada perubahan yang belum disimpan.</span>
            <Button className="rounded-full pointer-coarse:h-11" onClick={simpan} disabled={menyimpan}>
              {menyimpan ? "Menyimpan…" : "Simpan dekor"}
            </Button>
          </div>
        ) : null}
      </section>

      {lihatBiaya && (po.length || adaVendor) ? (
        <section className={KARTU}>
          <h2 className={JUDUL}>PO ke vendor</h2>
          <p className="pt-1 pb-4 text-sm text-muted-foreground">
            Satu PO per vendor untuk semua event yang ambil di tanggal yang sama. Cek dulu, lalu kirim sendiri ke vendornya.
          </p>
          {diubah ? (
            <p className="rounded-[12px] bg-perhatian-halus px-3.5 py-2.5 text-sm text-perhatian">Simpan dekor dulu supaya PO memakai isi terbaru.</p>
          ) : !awal.ambilTanggal ? (
            <p className="rounded-[12px] bg-perhatian-halus px-3.5 py-2.5 text-sm text-perhatian">Isi tanggal ambil bunga, lalu simpan, untuk membuat PO.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {po.map((p) => (
                <div key={p.idVendor} className="flex flex-col gap-3 rounded-[16px] border p-4">
                  <p className="font-medium">
                    {p.vendor}
                    <span className="font-normal text-muted-foreground"> · {p.jumlahEvent > 1 ? `${p.jumlahEvent} event digabung` : "1 event"}</span>
                  </p>
                  <div className="max-h-[28rem] overflow-auto rounded-[12px] bg-[#efeae2] p-3">
                    <div className="rounded-[10px] bg-card px-3 py-2 text-sm shadow-sm">
                      <TeksWa teks={p.teks} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <SalinTeks teks={p.teks} pesan={`PO ${p.vendor} tersalin.`} className="rounded-full pointer-coarse:h-11" />
                    <Button className="rounded-full pointer-coarse:h-11" render={<a href={`https://wa.me/${nomorWa(p.hp)}?text=${encodeURIComponent(p.teks)}`} target="_blank" rel="noreferrer" />}>
                      <Send className="size-4" /> Kirim ke {p.vendor}
                    </Button>
                  </div>
                  {!p.hp ? <p className="text-xs text-muted-foreground">Nomor WA vendor belum ada — WhatsApp akan minta pilih kontak. Isi nomornya di menu Supplier.</p> : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}

/** "0812-3456" → "628123456"; kosong → "" (wa.me tanpa nomor = pilih kontak). */
function nomorWa(hp: string | null): string {
  const d = (hp ?? "").replace(/\D/g, "");
  return d.startsWith("0") ? `62${d.slice(1)}` : d;
}

/** Status stok satu baris Milik Tiska: cukup / kurang (+ Sewa kekurangan) / belum dihitung / belum tertaut ke alat. */
function InfoStok({ b, stok, onSewa }: { b: Baris; stok: { butuh: number; tersedia: number | null; kurang: number } | undefined; onSewa: (b: Baris, kurang: number) => void }) {
  if (!b.idAlat || !stok) return <p className="text-xs text-muted-foreground">Pilih nama dari daftar alat Tiska supaya stoknya dicek.</p>;
  if (stok.tersedia === null)
    return (
      <p className="text-xs text-muted-foreground">
        Stok belum dihitung.{" "}
        <Link href="/peralatan" className="font-medium text-primary underline-offset-2 hover:underline">
          Hitung di Peralatan
        </Link>
      </p>
    );
  if (!stok.kurang)
    return (
      <p className="text-xs text-muted-foreground tabular-nums">
        Stok cukup · sisa {stok.tersedia - stok.butuh} {b.satuan} di hari itu
      </p>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-xs font-medium text-perhatian tabular-nums">
        Kurang {stok.kurang} {b.satuan} · tersedia {stok.tersedia}
      </p>
      <Button variant="outline" size="sm" className="h-8 rounded-full text-xs pointer-coarse:h-11" onClick={() => onSewa(b, stok.kurang)}>
        Sewa kekurangan
      </Button>
    </div>
  );
}

export const FormDekor = denganDraf(FormDekorIsi, (p) => ({ kunci: `dekor:${p.idEvent}`, kata: "dekor acara", ubah: p.awal.baris.length > 0, mati: !p.bolehUbah }));
