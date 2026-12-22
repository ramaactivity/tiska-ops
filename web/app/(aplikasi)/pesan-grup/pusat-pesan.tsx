"use client";

import { AppWindow, Bold, Check, Copy, Eye, FileClock, Globe, History, ImageIcon, Italic, LoaderCircle, Pencil, Plus, RotateCcw, Send, Strikethrough, Trash2, TriangleAlert, UserPlus } from "lucide-react";
import Link from "@/components/ui/intent-link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { DialogHapus } from "@/components/dialog-hapus";
import { InputSaran } from "@/components/input-saran";
import { type OpsiCari, PilihCari } from "@/components/pilih-cari";
import { PilihOrang } from "@/components/pilih-orang";
import { PilihTanggal } from "@/components/pilih-tanggal";
import { TeksWa } from "@/components/pratinjau-wa";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { bukaHasil } from "@/lib/aksi";
import { bedaBaris, type DrafPesan, teksUpdate } from "@/lib/riwayat-pesan";
import { type AnggotaTim, bentrokTim, type Orang, samaOrang, teksTim, type TugasHariItu } from "@/lib/buku-orang";
import { EMOJI_TISKA, isiTemplate, kapan, perluOrder, POTONGAN, SARAN_GRUP, tanggalGrup, type Template, VARIABEL, variabelDipakai } from "@/lib/pesan-grup";
import { cn } from "@/lib/utils";

import { simpanTimTanggal } from "../event/actions";
import { catatPesan, dataPesan, type DataPesan, hapusTemplate, jadikanEvent, kembalikanBawaan, simpanCatatanDapur, simpanDraf, simpanOrang, simpanTemplate, tampilkanLagi } from "./actions";
import { PanelTim } from "./panel-tim";

export type OrderPilihan = {
  id: string;
  pemesan: string;
  acara: string | null;
  cara: string;
  tempat: string | null;
  jam: string | null;
  /** jam = jam berangkat (kloter, atau isian sales di order retail — D-283), bukan jam acara. */
  berangkat: boolean;
  ringkas: string[];
  lebih: number;
  /** Order yang baru berupa invoice/quotation (belum jadi event): dipilih → event dibuat (jadikanEvent). */
  dokumen?: { disetujui: boolean; href: string };
};

/** Pilihan kotak "Cari order" lintas tanggal; id event, atau "i:<id>"/"q:<id>" untuk dokumen tanpa event. */
export type OrderCari = OpsiCari & { tanggal: string };

type Draf = { id: string; nama: string; emoji: string; grup: string; isi: string };
type Cara = "aplikasi" | "web";

const KELOMPOK_ORDER = new Set(["konfirmasi", "persiapan", "loading", "delivery", "update"]);
const diam = () => () => {};
/** "Senin 21.40" (WIB) untuk draf & riwayat. */
const waktuDraf = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso)).replace(":", ".");
const geser = (t: string, n: number) => new Date(Date.parse(`${t}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Blok otomatis yang kosong → kenapa & di mana melengkapinya. */
function blokKosong(kunci: string, idOrder: string | null, tanggal: string): { teks: string; href?: string; label?: string } | null {
  if (kunci === "jadwal_masak") return { teks: "Belum ada jadwal masak tersimpan untuk tanggal ini.", href: `/jadwal-masak?tgl=${tanggal}`, label: "Buat di Jadwal Masak" };
  if (kunci === "jadwal_tim") return { teks: "Order ini belum punya kloter & tim.", href: idOrder ? `/event/${idOrder}?tab=tim` : undefined, label: "Atur tim" };
  if (kunci === "delivery") return { teks: "Order ini belum punya driver.", href: "/pengiriman", label: "Tugaskan driver" };
  if (kunci === "update") return { teks: "Order ini belum pernah diubah sesudah dikonfirmasi." };
  return null;
}

/** Lembar PO to Kitchen dimuat di iframe tersembunyi lalu dipotret dengan alat gambar halaman cetak (D-112). */
async function potretPo(alamat: string, nama: string): Promise<File> {
  const bingkai = document.createElement("iframe");
  bingkai.setAttribute("aria-hidden", "true");
  bingkai.tabIndex = -1;
  bingkai.style.cssText = "position:fixed;left:-10000px;top:0;width:1100px;height:1600px;border:0;opacity:0;pointer-events:none";
  bingkai.src = `${alamat}${alamat.includes("?") ? "&" : "?"}_mesin=1`;
  document.body.append(bingkai);
  try {
    const batas = Date.now() + 25_000;
    type Jendela = Window & { tiskaGambarLembar?: (j: "png" | "jpg") => Promise<{ data: string }> };
    let potret: Jendela["tiskaGambarLembar"];
    while (!(potret = (bingkai.contentWindow as Jendela | null)?.tiskaGambarLembar)) {
      if (Date.now() > batas) throw new Error("Lembar PO tidak termuat.");
      await new Promise((r) => setTimeout(r, 300));
    }
    await bingkai.contentDocument?.fonts.ready;
    const { data } = await potret("png");
    return new File([await (await fetch(data)).blob()], `PO-Kitchen-${nama.replace(/[^\w-]+/g, "-")}.png`, { type: "image/png" });
  } finally {
    bingkai.remove();
  }
}

export function PusatPesan({
  tanggal,
  hariIni,
  order,
  cari,
  template,
  tersembunyi,
  orang,
  kendaraan,
  hariItu,
  bolehSimpanTim,
  dikabari,
  drafServer,
  ulang,
}: {
  tanggal: string;
  hariIni: string;
  order: OrderPilihan[];
  cari: OrderCari[];
  template: Template[];
  tersembunyi: Template[];
  orang: Orang[];
  kendaraan: { nilai: string; label: string }[];
  /** Semua penugasan di tanggal ini (cek bentrok). */
  hariItu: TugasHariItu[];
  /** Peran pengguna boleh mengubah tim event. */
  bolehSimpanTim: boolean;
  /** Jenis pesan yang sudah tercatat di Riwayat per order (lib/riwayat-pesan sudahDikabari). */
  dikabari: Record<string, string[]>;
  /** Draf yang belum dikirim dari perangkat mana pun. */
  drafServer: DrafPesan | null;
  /** "Pakai lagi" dari Riwayat: pesan lama dibuka sebagai teks manual. */
  ulang: { pilihId: string; idOrder: string | null; teks: string; jenis: string } | null;
}) {
  const router = useRouter();
  const hp = useSyncExternalStore(diam, () => matchMedia("(pointer: coarse)").matches, () => false);
  const [pilihId, setPilihId] = useState(ulang && template.some((x) => x.id === ulang.pilihId) ? ulang.pilihId : (template[0]?.id ?? ""));
  const [idOrder, setIdOrder] = useState<string | null>(ulang?.idOrder ?? null);
  const [emojiBuka, setEmojiBuka] = useState(false);
  const [draf, setDraf] = useState<Draf | null>(null);
  // dasar "" = teks dari luar template (Pakai lagi, Jadikan UPDATE, draf) — tidak memicu "Data order berubah".
  // jenis = jenis untuk Riwayat bila beda dari template (mis. "update").
  const [manual, setManual] = useState<{ teks: string; dasar: string; jenis?: string } | null>(ulang ? { teks: ulang.teks, dasar: "", jenis: ulang.jenis } : null);
  const [tawarDraf, setTawarDraf] = useState(Boolean(drafServer && !ulang));
  const [data, setData] = useState<DataPesan | null>(null);
  const [memuat, mulaiMuat] = useTransition();
  const [menyimpan, mulaiSimpan] = useTransition();
  const [lampir, setLampir] = useState<boolean | null>(null);
  const [po, setPo] = useState<{ alamat: string; berkas: File | null; gagal: boolean } | null>(null);
  const [cara, setCara] = useState<Cara | null>(null);
  const [tanyaCara, setTanyaCara] = useState(false);
  const [hapus, setHapus] = useState(false);
  const [timBaru, setTimBaru] = useState<AnggotaTim[]>([]);
  const [idKloter, setIdKloter] = useState("");
  const [jamKloter, setJamKloter] = useState("");
  const [muatUlang, setMuatUlang] = useState(0);
  const [sisipNama, setSisipNama] = useState(false);
  const [catatanDiubah, setCatatanDiubah] = useState<{ id: string; teks: string } | null>(null);
  const drafTersimpan = useRef(drafServer ? "ada" : "null");
  const kotak = useRef<HTMLTextAreaElement>(null);

  const t = template.find((x) => x.id === pilihId) ?? template[0];
  const orderAktif = order.find((o) => o.id === idOrder) ?? null;
  const idAktif = orderAktif?.id ?? null;
  const isi = draf ? draf.isi : (t?.isi ?? "");
  const butuhOrder = perluOrder(isi);
  const butuhMasak = isi.includes("{jadwal_masak}");
  const tim = [...(data?.tim?.anggota ?? []), ...timBaru];
  const pakaiTim = isi.includes("{tim}") && !draf;
  const bentrok = pakaiTim ? bentrokTim(tim, hariItu, idAktif) : {};
  const vars = {
    tanggal: tanggalGrup(tanggal),
    kapan: kapan(tanggal, hariIni),
    daftar_order: order.filter((o) => !o.dokumen || o.dokumen.disetujui).map((o, n) => `${n + 1}. ${o.pemesan}${o.acara && o.acara !== o.pemesan ? `-${o.acara}` : ""}`).join("\n"),
    ...(data?.data ?? {}),
    tim: teksTim(tim),
  };
  const hasil = isiTemplate(isi, vars, { kerangka: true });
  const teks = !draf && manual ? manual.teks : hasil;
  const grup = draf ? draf.grup : (t?.grup ?? "");
  // PO order terpilih; tanpa order, template jadwal masak memakai PO gabungan tanggal itu (M4).
  const sumberPo = (orderAktif ? data?.po : null) ?? (butuhMasak ? data?.poGabungan : null) ?? null;
  const poGabungan = Boolean(sumberPo && sumberPo === data?.poGabungan);
  const lampirPo = (lampir ?? (isi.includes("{konfirmasi}") || butuhMasak)) && Boolean(sumberPo);
  const kosong = data
    ? variabelDipakai(isi)
        .filter((k) => k in data.data && !data.data[k])
        .map((k) => blokKosong(k, orderAktif?.id ?? null, tanggal))
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];

  const belumKonfirmasi = order.filter((o) => o.dokumen?.disetujui !== false && !dikabari[o.id]?.includes("konfirmasi")).length;
  const labelJenis = (j: string) => (j === "update" ? "Update" : (template.find((x) => x.kunci === j || x.id === j)?.nama ?? j));
  // Jadikan UPDATE (M3): konfirmasi order ini sudah tercatat → bandingkan dengan isi sekarang.
  const riwayatKonfirmasi = !draf && isi.includes("{konfirmasi}") && orderAktif ? (data?.riwayat?.konfirmasi ?? null) : null;
  const pesanUpdate =
    riwayatKonfirmasi && orderAktif && data?.riwayat
      ? teksUpdate({ ke: data.riwayat.updateKe, pemesan: orderAktif.pemesan, acara: orderAktif.acara, lama: riwayatKonfirmasi.teks, baru: hasil })
      : null;

  // Data order & jadwal masak: dimuat ulang tiap order/tanggal berganti.
  useEffect(() => {
    if (!idAktif && !butuhMasak) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tanpa order tidak ada yang dimuat.
      setData(null);
      return;
    }
    let batal = false;
    mulaiMuat(async () => {
      try {
        const d = bukaHasil(await dataPesan(idAktif, tanggal, butuhMasak));
        if (!batal) setData(d);
      } catch (e) {
        if (!batal) toast.error(e instanceof Error ? e.message : "Data order gagal dimuat.");
      }
    });
    return () => {
      batal = true;
    };
  }, [idAktif, tanggal, butuhMasak, muatUlang]);

  // Gambar PO to Kitchen disiapkan lebih dulu, supaya tombol Kirim di HP langsung membuka lembar bagikan.
  // Pesan UPDATE (M4): PO bercap REVISI ke-n, baris yang berubah disorot — nomor & baris sama dengan pesannya.
  const sorotPo =
    manual?.jenis === "update" && riwayatKonfirmasi && data?.riwayat
      ? `?revisi=${data.riwayat.updateKe}${bedaBaris(riwayatKonfirmasi.teks, hasil)
          .tambah.slice(0, 40)
          .map((b) => `&ubah=${encodeURIComponent(b)}`)
          .join("")}`
      : "";
  const alamatPo = lampirPo && sumberPo ? `${sumberPo}${sorotPo}` : null;
  const namaPo = poGabungan ? `Gabungan-${tanggal}` : (orderAktif?.pemesan ?? "order");
  useEffect(() => {
    if (!alamatPo) return;
    let batal = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status lampiran mengikuti order yang dipilih.
    setPo({ alamat: alamatPo, berkas: null, gagal: false });
    potretPo(alamatPo, namaPo)
      .then((berkas) => !batal && setPo({ alamat: alamatPo, berkas, gagal: false }))
      .catch(() => !batal && setPo({ alamat: alamatPo, berkas: null, gagal: true }));
    return () => {
      batal = true;
    };
    // muatUlang: catatan dapur / tim baru disimpan → lembarnya berubah walau alamatnya sama, potret ulang.
  }, [alamatPo, namaPo, muatUlang]);
  const berkasPo = lampirPo && po?.alamat === alamatPo ? po?.berkas : null;
  // Alamat blob disimpan berpasangan dengan berkasnya: alamat yang sudah dilepas tidak pernah dipasang ke <img>.
  const [gambarPo, setGambarPo] = useState<{ berkas: File; url: string } | null>(null);
  useEffect(() => {
    if (!berkasPo) return;
    const url = URL.createObjectURL(berkasPo);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- alamat objek browser untuk pratinjau gambar.
    setGambarPo({ berkas: berkasPo, url });
    return () => {
      URL.revokeObjectURL(url);
      setGambarPo(null);
    };
  }, [berkasPo]);
  const urlPo = berkasPo && gambarPo?.berkas === berkasPo ? gambarPo.url : "";

  // Draf otomatis (M3): teks yang diedit / tim yang belum disimpan → server, 2,5 detik sesudah berhenti mengetik.
  const isiDraf = !draf && (manual || timBaru.length) ? { tanggal, pilihId, idOrder: idAktif, teks: manual?.teks ?? null, jenis: manual?.jenis ?? null, tim: timBaru } : null;
  const kunciDraf = JSON.stringify(isiDraf);
  useEffect(() => {
    // Selama tawaran "Lanjutkan draf" terbuka, draf lama di server tidak ditimpa.
    if (tawarDraf || kunciDraf === drafTersimpan.current) return;
    const jeda = setTimeout(() => {
      drafTersimpan.current = kunciDraf;
      simpanDraf(JSON.parse(kunciDraf))
        .then(bukaHasil)
        .catch((e: unknown) => toast.error(`Draf gagal disimpan: ${e instanceof Error ? e.message : "coba lagi"}`));
    }, 2500);
    return () => clearTimeout(jeda);
  }, [kunciDraf, tawarDraf]);

  /** Ganti template/order: editan manual dibuang, bisa dibatalkan sekali ketuk. */
  function buangManual() {
    if (!manual) return;
    const lama = manual;
    setManual(null);
    toast("Editan pesan sebelumnya diganti isi baru.", { action: { label: "Kembalikan", onClick: () => setManual(lama) } });
  }

  function pilihTemplate(id: string) {
    if (id === pilihId && !draf) return;
    buangManual();
    setDraf(null);
    setLampir(null);
    setPilihId(id);
  }

  /** Pilih order; invoice/quotation tanpa event dijadikan event dulu. `ke` = pindah ke tanggal lain (kotak Cari order). */
  function pilihOrder(id: string | null, ke?: string) {
    const pindah = () => ke && ke !== tanggal && router.push(`/pesan-grup?tgl=${ke}`, { scroll: false });
    if (id && /^[iq]:/.test(id)) {
      const dok = order.find((o) => o.id === id)?.dokumen;
      if (dok && !dok.disetujui)
        return void toast.error("Quotation ini belum disetujui klien, jadi belum bisa dikabari ke tim.", {
          action: { label: "Buka quotation", onClick: () => router.push(dok.href) },
        });
      return mulaiSimpan(async () => {
        try {
          const idEvent = bukaHasil(await jadikanEvent(id));
          gantiOrder(idEvent);
          toast.success("Order ini sekarang sudah jadi event.");
          if (!pindah()) router.refresh();
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Event belum bisa dibuat.");
        }
      });
    }
    gantiOrder(id);
    pindah();
  }

  function gantiOrder(id: string | null) {
    if (id === idOrder) return;
    buangManual();
    setIdOrder(id);
    setIdKloter("");
    if (timBaru.length) {
      // Tim yang belum disimpan milik order sebelumnya — jangan sampai ikut tersimpan ke order lain.
      const lama = timBaru;
      setTimBaru([]);
      toast("Tim yang belum disimpan dikosongkan.", { action: { label: "Kembalikan", onClick: () => setTimBaru(lama) } });
    }
  }

  function tambahOrang(o: { kunci: string; userId: string | null; nama: string; peran: string | null }) {
    if (tim.some((a) => samaOrang(a, o))) return void toast(`${o.nama} sudah ada di daftar.`);
    setTimBaru((x) => [...x, { kunci: o.kunci, userId: o.userId, nama: o.nama, peran: o.peran, tugas: "", kendaraanId: null, kendaraan: null, tersimpan: false }]);
  }

  async function simpanOrangBaru(nama: string) {
    bukaHasil(await simpanOrang({ id: "", nama, hp: "", peran: "", catatan: "" }));
  }

  function simpanTim() {
    if (!idAktif || !timBaru.length) return;
    mulaiSimpan(async () => {
      try {
        const n = bukaHasil(
          await simpanTimTanggal(idAktif, {
            tanggal,
            idKloter: idKloter || data?.tim?.kloter[0]?.id || null,
            jam: jamKloter,
            anggota: timBaru.map((a) => ({ userId: a.userId, nama: a.nama, peran: a.peran, kendaraanId: a.kendaraanId, tugas: a.tugas })),
          }),
        );
        setTimBaru([]);
        setJamKloter("");
        setMuatUlang((x) => x + 1);
        router.refresh();
        toast.success(n ? `${n} orang masuk tim event.` : "Semua orang ini sudah ada di tim event.");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Tim gagal disimpan.");
      }
    });
  }

  function ubahTeks(baru: string) {
    if (draf) setDraf({ ...draf, isi: baru });
    else setManual((m) => ({ teks: baru, dasar: m?.dasar ?? hasil, jenis: m?.jenis }));
  }

  /** Sisipkan di posisi kursor (atau bungkus teks yang diblok). */
  function sisip(depan: string, belakang = "") {
    const el = kotak.current;
    const nilai = draf ? draf.isi : teks;
    const a = el?.selectionStart ?? nilai.length;
    const b = el?.selectionEnd ?? nilai.length;
    ubahTeks(nilai.slice(0, a) + depan + nilai.slice(a, b) + belakang + nilai.slice(b));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(a + depan.length, b + depan.length);
    });
  }

  function mulaiUbah(baru = false) {
    setDraf(baru || !t ? { id: "", nama: "", emoji: "✍️", grup: "", isi: "" } : { id: t.id, nama: t.nama, emoji: t.emoji, grup: t.grup, isi: t.isi });
  }

  function simpan(sebagaiBaru = false) {
    if (!draf) return;
    mulaiSimpan(async () => {
      try {
        const id = bukaHasil(await simpanTemplate({ ...draf, id: sebagaiBaru ? "" : draf.id }));
        setDraf(null);
        setManual(null);
        setPilihId(id);
        toast.success(sebagaiBaru || !draf.id ? `Template "${draf.nama}" dibuat.` : `Template "${draf.nama}" disimpan.`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Template gagal disimpan.");
      }
    });
  }

  function jalankan(aksi: () => Promise<void>, pesan: string) {
    mulaiSimpan(async () => {
      try {
        await aksi();
        toast.success(pesan);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Gagal. Coba lagi.");
      }
    });
  }

  /** Riwayat (M3): yang disalin / dibuka di WhatsApp dicatat; draf di server ikut dibuang. */
  async function catat(c: "salin" | "hp" | Cara) {
    if (!t) return;
    try {
      bukaHasil(
        await catatPesan({
          jenis: manual?.jenis ?? t.kunci ?? t.id,
          nama: manual?.jenis === "update" ? "Update order" : t.nama,
          emoji: manual?.jenis === "update" ? "‼️" : t.emoji,
          idEvent: idAktif,
          tanggal,
          grup,
          teks,
          cara: c,
          po: c !== "salin" && Boolean(berkasPo),
        }),
      );
      drafTersimpan.current = kunciDraf;
    } catch (e) {
      toast.error(`Riwayat gagal dicatat: ${e instanceof Error ? e.message : "coba lagi"}`);
    }
  }

  function lanjutkanDraf() {
    if (!drafServer) return;
    setTawarDraf(false);
    if (template.some((x) => x.id === drafServer.pilihId)) setPilihId(drafServer.pilihId);
    setDraf(null);
    setIdOrder(drafServer.idOrder);
    setManual(drafServer.teks ? { teks: drafServer.teks, dasar: "", jenis: drafServer.jenis ?? undefined } : null);
    setTimBaru(drafServer.tim ?? []);
    if (drafServer.tanggal !== tanggal) router.push(`/pesan-grup?tgl=${drafServer.tanggal}`, { scroll: false });
  }

  async function salin() {
    if (!teks.trim()) return void toast.error("Pesannya masih kosong.");
    try {
      await navigator.clipboard.writeText(teks);
      toast.success(`Tersalin. Tempel di grup ${grup || "WA"}.`);
      void catat("salin");
    } catch {
      toast.error("Browser menolak menyalin. Blok teks di pratinjau lalu salin manual.");
    }
  }

  async function kirimHp() {
    const isiBagi: ShareData = berkasPo ? { text: teks, files: [berkasPo] } : { text: teks };
    if (navigator.canShare?.(isiBagi)) {
      try {
        await navigator.share(isiBagi);
        void catat("hp");
      } catch (e) {
        if ((e as Error).name !== "AbortError") toast.error("Menu bagikan gagal dibuka. Pakai Salin lalu tempel di grup.");
      }
      return;
    }
    await catat("hp");
    window.location.assign(`https://wa.me/?text=${encodeURIComponent(teks)}`);
  }

  async function kirimLaptop(c: Cara) {
    try {
      localStorage.setItem("cara-wa", c);
    } catch {
      // Tidak diingat bukan alasan untuk gagal.
    }
    setCara(c);
    setTanyaCara(false);
    void catat(c);
    // Teks terisi lewat tautan; papan klip dipakai untuk gambar PO (atau teks, sebagai cadangan).
    let gambarTersalin = false;
    try {
      if (berkasPo) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": berkasPo })]);
        gambarTersalin = true;
      } else await navigator.clipboard.writeText(teks);
    } catch {
      // Papan klip ditolak — gambar diunduh di bawah.
    }
    if (berkasPo && !gambarTersalin) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(berkasPo);
      a.download = berkasPo.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
    const isiUrl = encodeURIComponent(teks);
    if (c === "aplikasi") {
      const a = document.createElement("a");
      a.href = `whatsapp://send?text=${isiUrl}`;
      a.click();
    } else window.open(`https://web.whatsapp.com/send?text=${isiUrl}`, "whatsapp-web");
    toast.success(`Pilih grup ${grup || "tujuan"}, lalu tekan Enter.`, {
      description: berkasPo
        ? gambarTersalin
          ? "Sesudah itu tempel gambar PO to Kitchen: ⌘V (Mac) / Ctrl+V (Windows)."
          : "Gambar PO to Kitchen tersimpan di Unduhan — seret ke chat."
        : "Teks juga sudah tersalin, kalau perlu tempel manual.",
      duration: 9000,
    });
  }

  function kirim() {
    if (!teks.trim()) return void toast.error("Pesannya masih kosong.");
    if (butuhOrder && !orderAktif) return void toast.error("Pilih ordernya dulu di langkah 2.");
    if (hp) return void kirimHp();
    const ingat = cara ?? ((): Cara | null => {
      try {
        const v = localStorage.getItem("cara-wa");
        return v === "aplikasi" || v === "web" ? v : null;
      } catch {
        return null;
      }
    })();
    if (ingat) void kirimLaptop(ingat);
    else setTanyaCara(true);
  }

  const kelompok = [
    { judul: "Order & jadwal", isi: template.filter((x) => x.kunci && KELOMPOK_ORDER.has(x.kunci)) },
    { judul: "Tim & kantor", isi: template.filter((x) => x.kunci && !KELOMPOK_ORDER.has(x.kunci)) },
    { judul: "Template saya", isi: template.filter((x) => !x.kunci) },
  ].filter((k) => k.isi.length);

  const judulLangkah = "flex items-center gap-2.5 text-[0.9375rem] font-semibold text-primary-strong";
  const nomor = "grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary";

  const tombolKirim = (besar: boolean) => (
    <Popover open={tanyaCara} onOpenChange={setTanyaCara}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            className={cn("flex-1 gap-2 rounded-full", besar && "h-12 text-base")}
            disabled={Boolean(lampirPo && !berkasPo && !po?.gagal)}
            onClick={(e) => {
              e.preventDefault();
              kirim();
            }}
          />
        }
      >
        {lampirPo && !berkasPo && !po?.gagal ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
        Kirim ke WhatsApp
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] gap-3 p-4">
        <p className="text-sm font-semibold">WhatsApp di laptop ini dibuka lewat:</p>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["aplikasi", "Aplikasi", AppWindow, "terpasang di laptop"],
              ["web", "WhatsApp Web", Globe, "di tab browser"],
            ] as const
          ).map(([c, judul, Ikon, ket]) => (
            <button
              key={c}
              type="button"
              onClick={() => kirimLaptop(c)}
              className="flex flex-col items-start gap-1 rounded-[12px] border p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <Ikon className="size-5 text-muted-foreground" strokeWidth={1.75} />
              <span className="text-sm font-medium">{judul}</span>
              <span className="text-xs text-muted-foreground">{ket}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Pilihan diingat di laptop ini.</p>
      </PopoverContent>
    </Popover>
  );

  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,370px)] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_440px]">
      {tawarDraf && drafServer ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-primary/25 bg-info-halus px-4 py-3 text-sm lg:col-span-2">
          <FileClock className="size-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="font-medium">Ada draf yang belum dikirim</span>
            <span className="text-muted-foreground">
              {" "}
              · {template.find((x) => x.id === drafServer.pilihId)?.nama ?? "Pesan"} · {tanggalGrup(drafServer.tanggal)} · disimpan {waktuDraf(drafServer.waktu)}
            </span>
          </span>
          <Button type="button" size="sm" className="rounded-full" onClick={lanjutkanDraf}>
            Lanjutkan
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-full"
            onClick={() => {
              setTawarDraf(false);
              drafTersimpan.current = kunciDraf;
              simpanDraf(null)
                .then(bukaHasil)
                .catch((e: unknown) => toast.error(e instanceof Error ? e.message : "Draf gagal dibuang."));
            }}
          >
            Buang
          </Button>
        </div>
      ) : null}
      <div className="flex min-w-0 flex-col gap-6">
        {/* 1 — Template */}
        <section className="kartu @container flex flex-col gap-4 p-5">
          <h2 className={judulLangkah}>
            <span className={nomor}>1</span>
            Mau ngabarin apa?
          </h2>
          {kelompok.map((k) => (
            <div key={k.judul} className="flex flex-col gap-2">
              <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">{k.judul}</p>
              <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @4xl:grid-cols-5">
                {k.isi.map((x) => {
                  const aktif = x.id === t?.id && !(draf && !draf.id);
                  return (
                    <button
                      key={x.id}
                      type="button"
                      onClick={() => pilihTemplate(x.id)}
                      aria-pressed={aktif}
                      className={cn(
                        "flex min-h-14 items-center gap-2.5 rounded-[14px] border bg-card px-3 py-2.5 text-left text-sm font-medium transition-[background-color,border-color,transform] duration-200 ease-out active:scale-[0.98]",
                        aktif ? "border-primary bg-primary/[0.06] shadow-[inset_0_0_0_1px_var(--primary)]" : "hover:border-primary/40 hover:bg-accent",
                      )}
                    >
                      <span className="text-xl leading-none" aria-hidden>
                        {x.emoji}
                      </span>
                      <span className="min-w-0 leading-snug">{x.nama}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="rounded-full pointer-coarse:h-11" onClick={() => mulaiUbah(true)}>
              <Plus className="size-4" /> Template baru
            </Button>
            {tersembunyi.length ? (
              <Popover>
                <PopoverTrigger render={<Button type="button" variant="ghost" size="sm" className="rounded-full text-muted-foreground" />}>
                  <Eye className="size-4" /> {tersembunyi.length} disembunyikan
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[300px] gap-1 p-2">
                  {tersembunyi.map((x) => (
                    <div key={x.id} className="flex items-center justify-between gap-2 rounded-[10px] px-2 py-1.5">
                      <span className="text-sm">
                        {x.emoji} {x.nama}
                      </span>
                      <Button size="sm" variant="outline" className="rounded-full" disabled={menyimpan} onClick={() => jalankan(async () => bukaHasil(await tampilkanLagi(x.kunci!)), `"${x.nama}" ditampilkan lagi.`)}>
                        Tampilkan
                      </Button>
                    </div>
                  ))}
                </PopoverContent>
              </Popover>
            ) : null}
          </div>
        </section>

        {/* 2 — Tanggal & order */}
        <section className="kartu flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={judulLangkah}>
              <span className={nomor}>2</span>
              Tanggal & order
              {!butuhOrder ? <span className="text-sm font-normal text-muted-foreground">(boleh tanpa order)</span> : null}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["Hari ini", hariIni],
                ["Besok", geser(hariIni, 1)],
                ["Lusa", geser(hariIni, 2)],
              ].map(([label, tg]) => (
                <Button
                  key={tg}
                  type="button"
                  size="sm"
                  variant={tg === tanggal ? "default" : "outline"}
                  className="rounded-full pointer-coarse:h-11"
                  onClick={() => router.push(`/pesan-grup?tgl=${tg}`, { scroll: false })}
                >
                  {label}
                </Button>
              ))}
              <PilihTanggal value={tanggal} onChange={(v) => v && router.push(`/pesan-grup?tgl=${v}`, { scroll: false })} className="w-[11.5rem]" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cari-order" className="text-sm font-medium">
              Cari order di tanggal lain
            </label>
            <PilihCari
              id="cari-order"
              subBawah
              pilihan={cari}
              saatKosong={cari.filter((o) => o.tanggal >= hariIni).slice(0, 8)}
              onPilih={(o) => pilihOrder(o.id, (o as OrderCari).tanggal)}
              placeholder="Ketik nama pemesan, acara, atau nomor invoice/quotation"
            />
          </div>
          <p className="text-sm text-muted-foreground">{tanggalGrup(tanggal)} · {order.length ? `${order.length} order` : "belum ada order"}</p>
          {belumKonfirmasi ? (
            <p className="flex items-center gap-2 rounded-[12px] bg-perhatian-halus px-3.5 py-2.5 text-sm text-perhatian">
              <TriangleAlert className="size-4 shrink-0" />
              {belumKonfirmasi === order.length ? "Semua" : `${belumKonfirmasi} dari ${order.length}`} order belum tercatat dikonfirmasi ke grup.
            </p>
          ) : null}
          <ul className="flex flex-col gap-2">
            <li>
              <button
                type="button"
                onClick={() => pilihOrder(null)}
                aria-pressed={!orderAktif}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-[14px] border px-4 py-2.5 text-left text-sm transition-colors",
                  !orderAktif ? "border-primary bg-primary/[0.06]" : "bg-card hover:bg-accent",
                )}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">Tanpa order</span>
                  <span className="text-muted-foreground">Pengumuman, meeting, tugas umum</span>
                </span>
                {!orderAktif ? <Check className="ml-auto size-4 text-primary" /> : null}
              </button>
            </li>
            {order.map((o) => {
              const aktif = o.id === orderAktif?.id;
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => pilihOrder(o.id)}
                    aria-pressed={aktif}
                    className={cn(
                      "flex w-full items-start gap-4 rounded-[14px] border px-4 py-3 text-left transition-colors",
                      aktif ? "border-primary bg-primary/[0.06] shadow-[inset_0_0_0_1px_var(--primary)]" : "bg-card hover:bg-accent",
                    )}
                  >
                    <span className="w-14 shrink-0">
                      <span className="block font-mono text-[1.0625rem] font-semibold">{o.jam ?? "—"}</span>
                      <span className="block text-xs text-muted-foreground">{o.jam ? (o.berangkat ? "berangkat" : "acara") : "jam belum ada"}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        {o.pemesan}
                        {o.acara && o.acara !== o.pemesan ? <span className="font-normal text-muted-foreground"> · {o.acara}</span> : null}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {o.cara}
                        {o.tempat ? ` · ${o.tempat}` : ""}
                      </span>
                      {o.ringkas.length ? (
                        <span className="mt-1 block text-[13px] text-muted-foreground">
                          {o.ringkas.join(" · ")}
                          {o.lebih ? ` · +${o.lebih} lagi` : ""}
                        </span>
                      ) : null}
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {(dikabari[o.id] ?? []).map((j) => (
                          <span key={j} className="inline-flex items-center gap-1 rounded-full bg-lunas-halus px-2 py-0.5 text-xs text-lunas">
                            <Check className="size-3" /> {labelJenis(j)}
                          </span>
                        ))}
                        {o.dokumen && !o.dokumen.disetujui ? null : !dikabari[o.id]?.includes("konfirmasi") ? <span className="rounded-full bg-perhatian-halus px-2 py-0.5 text-xs text-perhatian">Belum dikonfirmasi ke grup</span> : null}
                      </span>
                    </span>
                    {aktif ? <Check className="mt-1 size-4 shrink-0 text-primary" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {/* Catatan dapur (M4): disimpan ke invoice/quotation → teks Konfirmasi, PO to Kitchen, dan TV dapur. */}
          {orderAktif && data && data.catatanDapur !== null && !memuat ? (
            <div className="flex flex-col gap-2 rounded-[14px] border bg-muted/30 p-3.5">
              <label htmlFor="catatan-dapur" className="text-sm font-medium">
                Catatan untuk dapur &amp; tim
                <span className="block text-[13px] font-normal text-muted-foreground">Dadakan, pinjam alat, kartu ucapan, permintaan klien — ikut di pesan Konfirmasi, gambar PO to Kitchen, dan TV dapur.</span>
              </label>
              <Textarea
                id="catatan-dapur"
                value={catatanDiubah?.id === orderAktif.id ? catatanDiubah.teks : data.catatanDapur}
                onChange={(e) => setCatatanDiubah({ id: orderAktif.id, teks: e.target.value })}
                placeholder="mis. ‼️ Dadakan · Pinjem 2 chafing dish · Kartu ucapan: Selamat Ulang Tahun Ibu"
                rows={2}
                maxLength={2000}
                className="min-h-16 bg-card"
              />
              {catatanDiubah?.id === orderAktif.id && catatanDiubah.teks.trim() !== data.catatanDapur ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="rounded-full pointer-coarse:h-11"
                    disabled={menyimpan}
                    onClick={() =>
                      jalankan(async () => {
                        bukaHasil(await simpanCatatanDapur(orderAktif.id, catatanDiubah.teks));
                        setCatatanDiubah(null);
                        setMuatUlang((n) => n + 1);
                      }, "Catatan dapur tersimpan — ikut di pesan, PO, dan TV dapur.")
                    }
                  >
                    {menyimpan ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />} Simpan catatan
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="rounded-full pointer-coarse:h-11" onClick={() => setCatatanDiubah(null)}>
                    Batal
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* 3 — Isi pesan / ubah template */}
        <section className="kartu flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={judulLangkah}>
              <span className={nomor}>3</span>
              {draf ? (draf.id ? "Ubah template" : "Template baru") : "Isi pesan"}
            </h2>
            {!draf ? (
              <div className="flex flex-wrap gap-2">
                {manual ? (
                  <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setManual(null)}>
                    <RotateCcw className="size-4" /> Isi ulang dari template
                  </Button>
                ) : null}
                <Button type="button" variant="outline" size="sm" className="rounded-full pointer-coarse:h-11" onClick={() => mulaiUbah()}>
                  <Pencil className="size-4" /> Ubah template
                </Button>
              </div>
            ) : null}
          </div>

          {draf ? (
            <div className="grid gap-3 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Ikon
                <Popover>
                  <PopoverTrigger render={<Button type="button" variant="outline" className="h-10 text-xl" />}>{draf.emoji}</PopoverTrigger>
                  <PopoverContent align="start" className="w-[300px] p-2">
                    <div className="grid grid-cols-8 gap-1">
                      {EMOJI_TISKA.map((em) => (
                        <button key={em} type="button" className="grid size-9 place-items-center rounded-[8px] text-xl hover:bg-accent" onClick={() => setDraf({ ...draf, emoji: em })}>
                          {em}
                        </button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Nama template
                <Input value={draf.nama} onChange={(e) => setDraf({ ...draf, nama: e.target.value })} maxLength={80} placeholder="mis. Kajian Rutin Senin" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
                Grup tujuan
                <InputSaran value={draf.grup} onChange={(v) => setDraf({ ...draf, grup: v })} saran={SARAN_GRUP} placeholder="mis. NEW Tim Kitchen TISKA" />
              </label>
            </div>
          ) : null}

          {(kosong.length || teks.includes("…")) && !draf ? (
            <div className="flex flex-col gap-1.5 rounded-[12px] bg-perhatian-halus px-3.5 py-2.5 text-sm text-perhatian">
              {teks.includes("…") ? (
                <p className="flex flex-wrap items-center gap-x-2">
                  <TriangleAlert className="size-4 shrink-0" />
                  Ganti tanda … dengan isinya sebelum dikirim.
                </p>
              ) : null}
              {kosong.map((k) => (
                <p key={k.teks} className="flex flex-wrap items-center gap-x-2">
                  <TriangleAlert className="size-4 shrink-0" />
                  {k.teks}
                  {k.href ? (
                    <Link href={k.href} className="font-semibold underline underline-offset-2">
                      {k.label}
                    </Link>
                  ) : null}
                </p>
              ))}
            </div>
          ) : null}
          {riwayatKonfirmasi && manual?.jenis !== "update" ? (
            pesanUpdate ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[12px] bg-perhatian-halus px-3.5 py-2.5 text-sm text-perhatian">
                <History className="size-4 shrink-0" />
                <span className="min-w-[12rem] flex-1">Sudah dikonfirmasi ke grup {waktuDraf(riwayatKonfirmasi.waktu)}, tapi isi order berubah sejak itu.</span>
                <Button type="button" size="sm" className="rounded-full pointer-coarse:h-11" onClick={() => setManual({ teks: pesanUpdate, dasar: "", jenis: "update" })}>
                  Buat pesan UPDATE
                </Button>
              </div>
            ) : (
              <p className="flex items-center gap-2 rounded-[12px] bg-lunas-halus px-3.5 py-2.5 text-sm text-lunas">
                <Check className="size-4 shrink-0" /> Sudah dikonfirmasi ke grup {waktuDraf(riwayatKonfirmasi.waktu)} — isinya masih sama.
              </p>
            )
          ) : null}
          {manual?.jenis === "update" && !draf ? (
            <p className="flex flex-wrap items-center gap-2 rounded-[12px] bg-info-halus px-3.5 py-2.5 text-sm">
              Pesan UPDATE: hanya baris yang berubah. Cek dulu, tambah keterangan bila perlu.
              <button type="button" className="font-semibold text-primary underline underline-offset-2" onClick={() => setManual(null)}>
                Kembali ke konfirmasi lengkap
              </button>
            </p>
          ) : null}
          {butuhOrder && !orderAktif && !draf ? (
            <p className="flex items-center gap-2 rounded-[12px] bg-info-halus px-3.5 py-2.5 text-sm">
              <TriangleAlert className="size-4 shrink-0 text-primary" /> Template ini memakai data order — pilih ordernya di langkah 2.
            </p>
          ) : null}
          {manual && manual.dasar && manual.dasar !== hasil && !draf ? (
            <p className="flex flex-wrap items-center gap-2 rounded-[12px] bg-info-halus px-3.5 py-2.5 text-sm">
              Data order berubah sejak pesan ini diedit.
              <button type="button" className="font-semibold text-primary underline underline-offset-2" onClick={() => setManual(null)}>
                Pakai isi terbaru
              </button>
            </p>
          ) : null}

          {pakaiTim ? (
            <PanelTim
              orang={orang}
              kendaraan={kendaraan}
              anggota={tim}
              bentrok={bentrok}
              onTambah={tambahOrang}
              onUbah={(kunci, ubah) => setTimBaru((x) => x.map((a) => (a.kunci === kunci ? { ...a, ...ubah } : a)))}
              onHapus={(kunci) => setTimBaru((x) => x.filter((a) => a.kunci !== kunci))}
              onSimpanBaru={simpanOrangBaru}
              simpan={
                orderAktif && data?.tim
                  ? {
                      kloter: data.tim.kloter,
                      boleh: bolehSimpanTim,
                      idKloter: idKloter || data.tim.kloter[0]?.id || "",
                      onKloter: setIdKloter,
                      jam: jamKloter,
                      onJam: setJamKloter,
                      onSimpan: simpanTim,
                      menyimpan,
                    }
                  : null
              }
            />
          ) : null}

          {/* Alat bantu: tebal/miring/coret, potongan, emoji Tiska, variabel (saat mengubah template). */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button type="button" variant="outline" size="icon-sm" className="pointer-coarse:size-11" aria-label="Tebal" title="Tebal (*teks*)" onClick={() => sisip("*", "*")}>
                <Bold className="size-4" />
              </Button>
              <Button type="button" variant="outline" size="icon-sm" className="pointer-coarse:size-11" aria-label="Miring" title="Miring (_teks_)" onClick={() => sisip("_", "_")}>
                <Italic className="size-4" />
              </Button>
              <Button type="button" variant="outline" size="icon-sm" className="pointer-coarse:size-11" aria-label="Coret" title="Coret (~teks~)" onClick={() => sisip("~", "~")}>
                <Strikethrough className="size-4" />
              </Button>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden />
              {POTONGAN.map((p) => (
                <Button key={p.label} type="button" variant="outline" size="sm" className="rounded-full pointer-coarse:h-11" onClick={() => sisip(p.teks)}>
                  {p.label}
                </Button>
              ))}
              <Popover open={sisipNama} onOpenChange={setSisipNama}>
                <PopoverTrigger render={<Button type="button" variant="outline" size="sm" className="rounded-full pointer-coarse:h-11" />}>
                  <UserPlus className="size-4" /> Nama
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[320px] gap-2 p-3">
                  <p className="text-sm font-medium">Sisipkan nama di posisi kursor</p>
                  <PilihOrang
                    autoFocus
                    orang={orang}
                    onSimpanBaru={simpanOrangBaru}
                    onPilih={(o) => {
                      setSisipNama(false);
                      sisip(o.nama);
                    }}
                  />
                </PopoverContent>
              </Popover>
              <Button type="button" variant={emojiBuka ? "default" : "outline"} size="sm" className="rounded-full pointer-coarse:h-11 lg:hidden" aria-expanded={emojiBuka} onClick={() => setEmojiBuka(!emojiBuka)}>
                😊 Emoji
              </Button>
            </div>
            <div className={cn("flex-wrap gap-0.5 lg:flex", emojiBuka ? "flex" : "hidden")} role="group" aria-label="Emoji">
              {EMOJI_TISKA.map((em) => (
                <button key={em} type="button" className="grid size-9 place-items-center rounded-[8px] text-lg pointer-coarse:size-11 transition-colors hover:bg-accent" onClick={() => sisip(em)}>
                  {em}
                </button>
              ))}
            </div>
            {draf ? (
              <div className="flex flex-col gap-1.5">
                <p className="text-[13px] text-muted-foreground">
                  Ketuk untuk menyisipkan data otomatis. <span className="font-mono">{"{…}"}</span> diganti isi order / tanggal saat pesan dibuat.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {VARIABEL.map((v) => (
                    <button
                      key={v.kunci}
                      type="button"
                      onClick={() => sisip(`{${v.kunci}}`)}
                      className="rounded-full border border-primary/25 bg-primary/[0.05] px-2.5 py-1 text-[13px] pointer-coarse:min-h-11 text-primary transition-colors hover:bg-primary/[0.1]"
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <Textarea
            ref={kotak}
            value={draf ? draf.isi : teks}
            onChange={(e) => ubahTeks(e.target.value)}
            placeholder={draf ? "Tulis templatenya. Sisipkan data otomatis dengan tombol di atas." : "Tulis pesannya…"}
            className="min-h-64 font-[inherit]"
            aria-label={draf ? "Isi template" : "Isi pesan"}
          />

          {draf ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" className="rounded-full" disabled={menyimpan} onClick={() => simpan()}>
                {menyimpan ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}
                {draf.id ? "Simpan template" : "Buat template"}
              </Button>
              {draf.id ? (
                <Button type="button" variant="outline" className="rounded-full" disabled={menyimpan} onClick={() => simpan(true)}>
                  <Plus className="size-4" /> Simpan sebagai template baru
                </Button>
              ) : null}
              <Button type="button" variant="ghost" className="rounded-full" onClick={() => setDraf(null)}>
                Batal
              </Button>
              <span className="flex-1" />
              {t?.diubah && draf.id === t.id ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="rounded-full"
                  disabled={menyimpan}
                  onClick={() =>
                    jalankan(async () => {
                      bukaHasil(await kembalikanBawaan(t.kunci!));
                      setDraf(null);
                    }, `"${t.nama}" kembali seperti bawaan.`)
                  }
                >
                  <RotateCcw className="size-4" /> Kembalikan ke bawaan
                </Button>
              ) : null}
              {draf.id ? (
                <Button type="button" variant="destructive" className="rounded-full" onClick={() => setHapus(true)}>
                  <Trash2 className="size-4" /> {draf.id.startsWith("b:") ? "Sembunyikan" : "Hapus"}
                </Button>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      {/* Pratinjau + kirim: menempel di kanan (laptop), di bawah isi (HP). */}
      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        <section className="kartu flex flex-col gap-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[0.9375rem] font-semibold text-primary-strong">Pratinjau di WhatsApp</h2>
            {memuat ? <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label="Memuat data order" /> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Ke grup: <span className="font-medium text-foreground">{grup || "pilih saat mengirim"}</span>
          </p>
          <div className="max-h-[min(60dvh,36rem)] overflow-y-auto rounded-[14px] bg-[#efeae2] p-3">
            <div className="rounded-[10px] rounded-tl-none bg-white px-3 py-2 text-[#111b21] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
              {berkasPo && urlPo ? (
                // eslint-disable-next-line @next/next/no-img-element -- berkas buatan browser (blob:), bukan gambar server.
                <img src={urlPo} alt="PO to Kitchen" className="mb-2 max-h-48 w-full rounded-[6px] object-cover object-top" />
              ) : null}
              {teks.trim() ? <TeksWa teks={teks} /> : <p className="text-sm text-[#667781]">Pesan masih kosong.</p>}
            </div>
          </div>

          {sumberPo && !draf ? (
            <label className="flex items-start gap-3 rounded-[12px] border px-3.5 py-3 text-sm">
              <Checkbox checked={lampirPo} onCheckedChange={(v) => setLampir(Boolean(v))} className="mt-0.5" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-1.5 font-medium">
                  <ImageIcon className="size-4 text-primary" /> {poGabungan ? "Lampirkan PO to Kitchen gabungan" : sorotPo ? "Lampirkan PO to Kitchen (REVISI)" : "Lampirkan PO to Kitchen"}
                </span>
                <span className="text-muted-foreground">
                  {!lampirPo
                    ? poGabungan
                      ? "Satu gambar berisi semua pesanan tanggal ini + total masak (tanpa harga)."
                      : "Gambar lembar dapur (tanpa harga) ikut terkirim."
                    : berkasPo
                      ? "Gambar siap — ikut terkirim bersama pesan."
                      : po?.gagal
                        ? "Gambar gagal disiapkan. Pesan tetap bisa dikirim; gambar bisa diambil dari halaman PO."
                        : "Menyiapkan gambar…"}
                </span>
              </span>
            </label>
          ) : null}

          <div className="hidden gap-2 lg:flex">
            <Button type="button" variant="outline" className="gap-2 rounded-full" onClick={salin}>
              <Copy className="size-4" /> Salin
            </Button>
            {tombolKirim(false)}
          </div>
          <p className="hidden text-xs text-muted-foreground lg:block">
            WhatsApp terbuka dengan pesan sudah terisi → pilih grupnya → Enter.{" "}
            {cara ? (
              <button type="button" className="underline underline-offset-2" onClick={() => setTanyaCara(true)}>
                Ganti cara buka ({cara === "aplikasi" ? "Aplikasi" : "WhatsApp Web"})
              </button>
            ) : null}
          </p>
        </section>
      </aside>

      {/* HP: tombol selalu di jangkauan jempol. */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t bg-card/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <Button type="button" variant="outline" className="h-12 gap-2 rounded-full px-5 text-base" onClick={salin}>
          <Copy className="size-4" /> Salin
        </Button>
        {tombolKirim(true)}
      </div>

      {draf?.id ? (
        <DialogHapus
          terbuka={hapus}
          onTerbukaChange={setHapus}
          judul={draf.id.startsWith("b:") ? `Sembunyikan "${draf.nama}"?` : `Hapus template "${draf.nama}"?`}
          labelTombol={draf.id.startsWith("b:") ? "Sembunyikan" : "Hapus permanen"}
          onHapus={async () => {
            bukaHasil(await hapusTemplate(draf.id));
            setHapus(false);
            setDraf(null);
            setPilihId(template.find((x) => x.id !== draf.id)?.id ?? "");
            toast.success(draf.id.startsWith("b:") ? "Template disembunyikan. Bisa ditampilkan lagi dari tombol di langkah 1." : "Template dihapus.");
          }}
        >
          {draf.id.startsWith("b:")
            ? "Template bawaan tidak hilang — hanya disembunyikan dari daftar dan bisa ditampilkan lagi kapan saja."
            : "Template ini hilang dari daftar untuk semua orang. Pesan yang sudah terkirim di grup tidak terpengaruh."}
        </DialogHapus>
      ) : null}
    </div>
  );
}
