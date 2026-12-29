"use client";

import { createContext, type ComponentType, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { DrafTertunda } from "@/components/draf-tertunda";
import { PERLU_DIPERBARUI } from "@/components/info-pembaruan";
import { izinkanMuatUlang, JagaTinggalkan } from "@/components/jaga-tinggalkan";
import { Button } from "@/components/ui/button";
import { aturPenunjuk, daftarDraf, type Draf, hapusDraf, penunjukDraf, sebabGagal, simpanDraf, waktuDraf } from "@/lib/draf-lokal";

/*
 * Draft otomatis untuk semua form selain quotation/invoice (D-288). Cara memasang:
 *   export const FormX = denganDraf(FormXIsi, (p) => ({ kunci: `x:${p.id}`, kata: "data x" }));
 * lalu di dalam FormXIsi: useState → useIsian("nama", awal) untuk setiap isian, dan aksi simpan lewat useDraf().
 * Input/Textarea/PilihTanggal/PilihJam/IsianRupiahForm yang memakai `name` + `defaultValue` ikut sendiri.
 */

type Isi = Record<string, unknown>;
type Simpanan = Draf<Isi>;
type Kabar = { berubah: boolean; status: { waktu: number } | "gagal" | null };
const SEPI: Kabar = { berubah: false, status: null };

/** Pencatat isian satu form. Di luar React supaya setiap ketikan tidak menggambar ulang seluruh form. */
class Buku {
  awal = new Map<string, string>();
  kini = new Map<string, string>();
  kabar: Kabar = SEPI;
  pernah = false;
  /** Sesudah tersimpan, form boleh mengosongkan isiannya sebentar tanpa dianggap ketikan baru. */
  tenangSampai = 0;
  terjadwal = false;
  /** Isi yang terakhir ditulis: memasang ulang form tanpa mengubah apa pun tidak memperbarui jam draft. */
  ditulis = "";
  pendengar = new Set<() => void>();
  constructor(
    readonly pemakai: string,
    readonly id: string,
    readonly kunci: string,
    readonly kata: string,
    readonly pulih: Simpanan | null,
    readonly lewatTombol: boolean,
  ) {
    this.pernah = Boolean(pulih);
    if (pulih) {
      this.kini = new Map(Object.entries(pulih.isi).map(([k, v]) => [k, teksNilai(v)]));
      this.ditulis = JSON.stringify(pulih.isi);
    }
  }
  /**
   * Isian (baru) tampil: pakai ketikan yang belum disimpan bila ada, selain itu nilai dari halaman. Dialog yang ditutup
   * lalu dibuka lagi memasang ulang isiannya — ketikannya tidak boleh hilang karena itu.
   */
  pasang(nama: string): string | undefined {
    const v = this.kini.get(nama);
    return v !== undefined && v !== this.awal.get(nama) ? v : undefined;
  }
  catat(nama: string, nilai: string) {
    this.kini.set(nama, nilai);
    if (this.terjadwal) return;
    this.terjadwal = true;
    // Semua isian yang berubah bersamaan ditulis sekali, tetap sebelum ketikan berikutnya.
    queueMicrotask(() => {
      this.terjadwal = false;
      this.tulis();
    });
  }
  tulis() {
    // ponytail: ketikan dalam ½ detik sesudah tersimpan ikut jadi patokan; terlindungi lagi di ketikan berikutnya.
    if (Date.now() < this.tenangSampai) this.awal = new Map(this.kini);
    const berubah = [...this.kini].some(([k, v]) => this.awal.get(k) !== v);
    if (!berubah) {
      if (this.pernah) this.buang();
      return this.umumkan(SEPI);
    }
    const isi = Object.fromEntries([...this.kini].map(([k, v]) => [k, JSON.parse(v) as unknown]));
    const teks = JSON.stringify(isi);
    if (teks === this.ditulis && this.pernah) return this.umumkan({ berubah: true, status: this.kabar.status ?? { waktu: this.pulih?.waktu ?? Date.now() } });
    this.ditulis = teks;
    const waktu = Date.now();
    const ok = simpanDraf(this.pemakai, {
      id: this.id,
      jenis: this.kunci,
      alamat: this.kunci,
      judul: this.judul(),
      ringkas: "Belum disimpan",
      waktu,
      // Patokan pertama dipertahankan selama draft hidup, supaya peringatan "data aslinya sempat diubah" tidak hilang sendiri.
      patokan: JSON.stringify({ ...Object.fromEntries(this.awal), ...patokanLama(this.pulih) }),
      isi,
    });
    this.pernah = true;
    if (ok) aturPenunjuk(this.kunci, this.id);
    this.umumkan({ berubah: true, status: ok ? { waktu } : "gagal" });
  }
  /** Isian teks pertama yang diubah, supaya beberapa draft bisa dibedakan. */
  judul() {
    const kata = this.kata[0].toUpperCase() + this.kata.slice(1);
    for (const [k, v] of this.kini) {
      const n: unknown = this.awal.get(k) === v ? null : JSON.parse(v);
      const o = (Array.isArray(n) ? n[0] : n) as { label?: unknown; nama?: unknown } | string | null | undefined;
      const teks = typeof o === "string" ? o : (o?.label ?? o?.nama);
      if (typeof teks === "string" && /[a-z]{3}/i.test(teks)) return `${kata}: ${teks.slice(0, 80)}`;
    }
    return kata;
  }
  buang() {
    this.pernah = false;
    hapusDraf(this.pemakai, this.id);
    aturPenunjuk(this.kunci, null);
  }
  /** Server memastikan tersimpan: isi sekarang (termasuk yang dikosongkan sesudahnya) jadi patokan baru. */
  selesai() {
    this.buang();
    this.awal = new Map(this.kini);
    this.tenangSampai = Date.now() + 500;
    this.umumkan(SEPI);
    izinkanMuatUlang();
  }
  umumkan(k: Kabar) {
    if (k === this.kabar) return;
    this.kabar = k;
    for (const f of this.pendengar) f();
  }
  dengar = (f: () => void) => {
    this.pendengar.add(f);
    return () => void this.pendengar.delete(f);
  };
}

function patokanLama(d: Simpanan | null): Record<string, string> {
  try {
    return d ? (JSON.parse(d.patokan) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
const teksNilai = (v: unknown) => JSON.stringify(v === undefined ? null : v);
const KonteksBuku = createContext<Buku | null>(null);
const KonteksPemakai = createContext<string | null>(null);
/** Dipasang sekali di kerangka aplikasi: draft terpisah per akun. */
export const PemakaiDraf = KonteksPemakai.Provider;

function ambil<T>(buku: Buku | null, nama: string | undefined, awal: T): T {
  const t = nama ? buku?.pasang(nama) : undefined;
  if (t === undefined) return awal;
  const v: unknown = JSON.parse(t);
  return (v === null && awal === undefined ? undefined : v) as T;
}

/**
 * Pengganti useState untuk isian form: ikut draft bila form dibungkus `denganDraf`, selain itu useState biasa.
 * Nilai harus bisa ditulis sebagai JSON. JANGAN untuk kata sandi. `tetapkan` = nilai baru dari server, bukan ketikan.
 */
export function useIsian<T>(nama: string | undefined, nilaiAwal: T | (() => T)) {
  const buku = useContext(KonteksBuku);
  const [awal, setAwal] = useState(nilaiAwal);
  const [nilai, setNilai] = useState<T>(() => ambil(buku, nama, awal));
  useEffect(() => {
    if (buku && nama) buku.awal.set(nama, teksNilai(awal));
  }, [buku, nama, awal]);
  useEffect(() => {
    if (buku && nama) buku.catat(nama, teksNilai(nilai));
  }, [buku, nama, nilai]);
  const tetapkan = (v: T) => {
    setAwal(() => v);
    setNilai(() => v);
  };
  return [nilai, setNilai, tetapkan] as const;
}

/** Untuk isian bawaan browser (`name` + `defaultValue`): nilai awal dari draft + pencatat ketikan. */
export function useBawaanDraf(nama: string | undefined, nilaiAwal: string) {
  const buku = useContext(KonteksBuku);
  const [awal] = useState(nilaiAwal);
  /** undefined = tidak ada draft untuk isian ini: pakai nilai awal dari halaman. */
  const [bawaan] = useState(() => ambil<string | undefined>(buku, nama, undefined));
  useEffect(() => {
    if (!buku || !nama) return;
    buku.awal.set(nama, teksNilai(awal));
    buku.catat(nama, teksNilai(bawaan ?? awal));
  }, [buku, nama, awal, bawaan]);
  return {
    bawaan,
    catat: (v: string) => {
      if (buku && nama) buku.catat(nama, teksNilai(v));
    },
  };
}

const berhasil = (h: unknown) => Boolean(h && typeof h === "object" && (("sukses" in h && h.sukses) || ("ok" in h && h.ok)));

export function useDraf() {
  const buku = useContext(KonteksBuku);
  return useMemo(() => {
    const selesai = () => buku?.selesai();
    /** Aksi simpan melempar galat → pesan untuk orangnya. Pengalihan sesudah berhasil diteruskan ke Next. */
    const tangkap = (galat: unknown, cadangan = "Gagal menyimpan."): string => {
      const digest = (galat as { digest?: unknown } | null)?.digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_")) {
        // Dialihkan ke halaman masuk = sesi habis, BUKAN tersimpan.
        if (digest.startsWith("NEXT_REDIRECT") && !/;\/masuk\b/.test(digest)) selesai();
        throw galat;
      }
      const sebab = sebabGagal(galat, navigator.onLine);
      const aman = buku ? " Isian Anda aman sebagai draft." : "";
      if (sebab === "aplikasi-baru") {
        window.dispatchEvent(new Event(PERLU_DIPERBARUI));
        return `Belum tersimpan: Tiska Ops baru saja diperbarui.${aman} Tekan “Perbarui sekarang”, lalu simpan lagi.`;
      }
      if (sebab === "koneksi") return `Koneksi terputus saat menyimpan.${aman} Setelah internet kembali, cek dulu apakah datanya sudah masuk; kalau belum, simpan lagi.`;
      return galat instanceof Error && galat.message ? galat.message : cadangan;
    };
    /** Membungkus server action untuk useActionState. */
    const aksi =
      <K extends { pesan?: string }>(kerja: (sebelumnya: K, data: FormData) => Promise<K>) =>
      async (sebelumnya: K, data: FormData): Promise<K> => {
        try {
          const h = await kerja(sebelumnya, data);
          if (berhasil(h)) selesai();
          return h;
        } catch (e) {
          return { pesan: tangkap(e) } as K;
        }
      };
    return {
      selesai,
      tangkap,
      aksi,
      /** Form ini sedang memakai isi draft. */
      dipulihkan: Boolean(buku?.pulih),
      /** Baru saja ditekan "Lanjutkan": dialog yang memuat form ini harus langsung terbuka lagi. */
      dilanjutkan: Boolean(buku?.lewatTombol),
      /** Ada ketikan yang belum disimpan — jangan dikosongkan saat dialog dibuka ulang. */
      adaIsian: () => Boolean(buku?.pernah),
    };
  }, [buku]);
}

const KonteksPulihkan = createContext<((d: Simpanan) => void) | null>(null);

type Atur = {
  /** Penanda form + datanya, mis. "lead:12" atau "po-baru". Draft hanya ditawarkan di form dengan kunci yang sama. */
  kunci: string;
  /** Sebutan untuk orangnya: "PO", "data karyawan". */
  kata: string;
  /** Form mengubah data yang sudah ada → tombolnya "Pakai isi yang tersimpan". */
  ubah?: boolean;
  /** Hanya melihat (tidak boleh mengubah) → tanpa draft. */
  mati?: boolean;
  /** Form menaruh <KabarDraf /> sendiri (dialog, kartu di tengah halaman). */
  sendiri?: boolean;
};

export function denganDraf<P extends object>(Form: ComponentType<P>, atur: (props: P) => Atur) {
  return function FormBerdraf(props: P) {
    const pemakai = useContext(KonteksPemakai);
    const a = atur(props);
    if (!pemakai || a.mati) return <Form {...props} />;
    return <Wadah key={a.kunci} Form={Form} isiProps={props} pemakai={pemakai} {...a} />;
  };
}

function Wadah<P extends object>({ Form, isiProps, pemakai, kunci, kata, ubah = false, sendiri = false }: Atur & { Form: ComponentType<P>; isiProps: P; pemakai: string }) {
  const [pulih, setPulih] = useState<{ ke: number; draf: Simpanan; tombol: boolean } | null>(null);
  const buku = useMemo(() => new Buku(pemakai, pulih?.draf.id ?? crypto.randomUUID(), kunci, kata, pulih?.draf ?? null, pulih?.tombol ?? false), [pemakai, kunci, kata, pulih]);
  const lanjutkan = useMemo(() => (draf: Simpanan, tombol = true) => setPulih((l) => ({ ke: (l?.ke ?? 0) + 1, draf, tombol })), []);
  // Tab yang sama dimuat ulang / kembali ke form ini → isian terakhir langsung terisi lagi.
  useEffect(() => {
    const id = penunjukDraf(kunci);
    const d = id ? daftarDraf<Isi>(pemakai, kunci).find((x) => x.id === id) : undefined;
    // Penyimpanan browser (sistem luar) baru bisa dibaca setelah halaman tampil.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d) lanjutkan(d, false);
    // Dialog tertutup sesudah refresh: tanpa kabar ini isiannya dikira hilang. Sekali per draft.
    if (d && sendiri && !dikabari.has(d.id)) {
      dikabari.add(d.id);
      toast(`Isian ${kata} Anda belum disimpan dan masih ada.`, {
        id: `draf-${d.id}`,
        description: "Buka lagi formnya untuk melanjutkan.",
        // Di atas: di HP, toast bawah menutupi tombol Simpan dialog.
        position: "top-center",
      });
    }
  }, [pemakai, kunci, kata, sendiri, lanjutkan]);
  return (
    <KonteksBuku.Provider value={buku}>
      <KonteksPulihkan.Provider value={lanjutkan}>
        <KonteksUbah.Provider value={ubah}>
          {sendiri ? null : <KabarDraf className="mb-4" />}
          <Form key={pulih?.ke ?? 0} {...isiProps} />
          {sendiri ? null : <StatusDraf className="mt-3" />}
        </KonteksUbah.Provider>
      </KonteksPulihkan.Provider>
    </KonteksBuku.Provider>
  );
}
const KonteksUbah = createContext(false);
const dikabari = new Set<string>();
/** Form di dalam bagian lipat (<details>) dibuka supaya isian yang dikembalikan langsung terlihat. */
const bukaLipatan = (el: HTMLElement | null) => {
  const lipat = el?.closest("details");
  if (lipat) lipat.open = true;
};

/** Isian di server yang berubah sejak draft dibuat (hanya isian yang dikenal keduanya; kunci baris acak diabaikan). */
export function patokanBeda(lama: Record<string, string>, kini: Map<string, string>): boolean {
  const bersih = (t: string) => t.replace(/"kunci":("[^"]*"|\d+),?/g, "");
  return Object.entries(lama).some(([k, v]) => kini.has(k) && bersih(kini.get(k)!) !== bersih(v));
}

const diam = () => () => {};
const useKabar = (buku: Buku | null) =>
  useSyncExternalStore(buku?.dengar ?? diam, () => buku?.kabar ?? SEPI, () => SEPI);

/** Kabar draft + penawaran melanjutkan. Dipasang otomatis di atas form, atau sendiri di dalam dialog (`sendiri`). */
export function KabarDraf({ className }: { className?: string }) {
  const buku = useContext(KonteksBuku);
  const lanjutkan = useContext(KonteksPulihkan);
  const ubah = useContext(KonteksUbah);
  const { berubah, status } = useKabar(buku);
  const [basi, setBasi] = useState(false);
  useEffect(() => {
    if (!buku) return;
    if (buku.pulih) toast.dismiss(`draf-${buku.pulih.id}`);
    // Patokan form lengkap setelah semua isian terpasang.
    const t = setTimeout(() => setBasi(Boolean(buku.pulih && patokanBeda(patokanLama(buku.pulih), buku.awal))));
    return () => clearTimeout(t);
  }, [buku]);
  if (!buku || !lanjutkan) return null;
  return (
    <>
      <JagaTinggalkan berubah={berubah} onTinggalkan={() => aturPenunjuk(buku.kunci, null)} />
      {buku.pulih && berubah ? (
        <div ref={bukaLipatan} role="status" className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] border border-info-garis bg-info-halus px-4 py-3 ${className ?? ""}`}>
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-[0.9375rem] font-medium">Isian terakhir Anda sudah dikembalikan</p>
            <p className="text-sm text-muted-foreground">
              Draft {waktuDraf(buku.pulih.waktu)}, belum disimpan.
              {ubah && basi ? " Setelah draft ini dibuat, data aslinya sempat diubah. Periksa lagi sebelum menyimpan." : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-11 sm:h-10"
            onClick={() => {
              // Draft-nya tidak dihapus: tetap ditawarkan lagi di form ini.
              aturPenunjuk(buku.kunci, null);
              izinkanMuatUlang();
              location.reload();
            }}
          >
            {ubah ? "Pakai isi yang tersimpan" : "Mulai dari kosong"}
          </Button>
        </div>
      ) : (
        <DrafTertunda<Isi>
          pemakai={buku.pemakai}
          jenis={buku.kunci}
          kata={buku.kata}
          kecuali={buku.id}
          className={className}
          onLanjutkan={(d) => {
            lanjutkan(d);
            return true;
          }}
        />
      )}
      {status === "gagal" ? (
        <p role="alert" className={`text-sm text-destructive ${className ?? ""}`}>
          Draft otomatis tidak aktif: penyimpanan browser ini penuh atau dimatikan. Simpan secara berkala.
        </p>
      ) : null}
    </>
  );
}

/** Baris kecil "Draft tersimpan…", di bawah form supaya isian tidak bergeser saat mulai mengetik. */
export function StatusDraf({ className }: { className?: string }) {
  const { status } = useKabar(useContext(KonteksBuku));
  if (!status || status === "gagal") return null;
  return <p className={`text-xs text-muted-foreground ${className ?? ""}`}>Draft tersimpan di perangkat ini, {waktuDraf(status.waktu)}</p>;
}
