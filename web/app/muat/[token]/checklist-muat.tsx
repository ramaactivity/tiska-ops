"use client";

import { AlertTriangle, Camera, Check, CircleCheck, Flower2, Home, Minus, Plus, Truck, UserRound, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { type FotoSetup, GaleriFotoSetup } from "@/components/foto-setup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { bukaHasil } from "@/lib/aksi";
import { cekPulang, perArea, perluPulang, type SumberDekor } from "@/lib/dekor";
import { kecilkanFoto } from "@/lib/foto";
import { cn } from "@/lib/utils";

import { hapusFotoSetup, mintaUnggahFotoPulang, mintaUnggahFotoSetup, simpanFotoSetup, simpanMuat, simpanPulang } from "./actions";

type Foto = { kunci: string; url: string };
type Baris = {
  id: string;
  area: string;
  nama: string;
  qty: number;
  satuan: string;
  sumber: SumberDekor;
  catatan: string;
  dibawa: number | null;
  dimuat: string | null;
  pulang: string | null;
  rusak: number;
  hilang: number;
  foto: Foto[];
};
type Pulang = { cara: "semua" | "masalah" | null; rusak: number; hilang: number; foto: Foto[] };

const KUNCI_NAMA = "tiska-checklist-oleh";
const dengarSimpanan = (ubah: () => void) => {
  window.addEventListener("storage", ubah);
  return () => window.removeEventListener("storage", ubah);
};
const angka = (n: number) => String(n).replace(".", ",");

/**
 * Checklist kapten (docs/29 M3–M4, docs/08: pengguna 50+, tanpa mengetik, tombol besar). Tiga langkah: Muat (berangkat),
 * Setup (foto hasil tata per area), Pulang (kembali / rusak / hilang + foto). Nama pengisi dipilih sekali lalu diingat.
 */
export function ChecklistMuat({
  token,
  acara,
  tanggal,
  tempat,
  tema,
  berlaku,
  sudahAcara,
  orang,
  baris,
  area,
  fotoSetup,
}: {
  token: string;
  acara: string;
  tanggal: string | null;
  tempat: string | null;
  tema: string | null;
  berlaku: boolean;
  sudahAcara: boolean;
  orang: string[];
  baris: Baris[];
  area: string[];
  fotoSetup: FotoSetup[];
}) {
  const router = useRouter();
  // Nama pengisi diingat di HP ini (kapten yang sama biasanya mengisi muat & pulang); null = pakai yang tersimpan.
  const simpanan = useSyncExternalStore(dengarSimpanan, () => localStorage.getItem(KUNCI_NAMA) ?? "", () => "");
  const [ketikan, setOleh] = useState<string | null>(null);
  const oleh = ketikan ?? simpanan;
  const [ketikNama, setKetikNama] = useState(false);
  // Belum dimuat → Muat; sudah dimuat → Setup sampai ada foto; hari acara lewat → Pulang.
  const [langkah, setLangkah] = useState<"muat" | "setup" | "pulang">(() =>
    !baris.some((b) => b.dibawa !== null) ? "muat" : !fotoSetup.length ? "setup" : sudahAcara ? "pulang" : "setup",
  );
  const [muat, setMuat] = useState<Record<string, number | null>>(() => Object.fromEntries(baris.map((b) => [b.id, b.dibawa])));
  const [kurang, setKurang] = useState<Set<string>>(() => new Set(baris.filter((b) => b.dibawa !== null && b.dibawa < b.qty).map((b) => b.id)));
  const [pulang, setPulang] = useState<Record<string, Pulang>>(() =>
    Object.fromEntries(
      baris.map((b) => [b.id, { cara: b.pulang ? (b.rusak || b.hilang || b.foto.length ? "masalah" : "semua") : null, rusak: b.rusak, hilang: b.hilang, foto: b.foto }]),
    ),
  );
  const [menyimpan, mulai] = useTransition();

  const pilihNama = (n: string) => {
    setOleh(n);
    localStorage.setItem(KUNCI_NAMA, n);
  };

  if (!berlaku)
    return (
      <section className="kartu p-5">
        <h1 className="text-lg font-semibold">{acara}</h1>
        <p className="pt-2 text-base text-muted-foreground">Link checklist ini sudah tidak berlaku. Minta link baru ke admin kalau masih perlu mengisi.</p>
      </section>
    );

  const dicentang = baris.filter((b) => muat[b.id] !== null).length;
  const daftarPulang = baris.filter((b) => perluPulang({ sumber: b.sumber, dibawa: b.dibawa }));
  const dicekPulang = daftarPulang.filter((b) => pulang[b.id]?.cara).length;
  const ubahPulang = (id: string, isi: Partial<Pulang>) => setPulang((p) => ({ ...p, [id]: { ...p[id], ...isi } }));

  function simpan() {
    if (!oleh) return void toast.error("Pilih nama kamu dulu di atas.");
    mulai(async () => {
      try {
        if (langkah === "muat") {
          bukaHasil(await simpanMuat(token, oleh, baris.map((b) => ({ id: b.id, dibawa: muat[b.id] }))));
          toast.success(`Muat tersimpan · ${dicentang} dari ${baris.length} barang.`);
        } else {
          const isi = daftarPulang.flatMap((b) => {
            const p = pulang[b.id];
            if (!p?.cara) return [];
            const masalah = p.cara === "masalah";
            const r = { id: b.id, rusak: masalah ? p.rusak : 0, hilang: masalah ? p.hilang : 0, foto: masalah ? p.foto.map((f) => f.kunci) : [] };
            const salah = cekPulang({ nama: b.nama, dibawa: b.dibawa ?? 0, rusak: r.rusak, hilang: r.hilang });
            if (salah) throw new Error(salah);
            return [r];
          });
          if (!isi.length) throw new Error("Belum ada barang yang dicek pulang.");
          bukaHasil(await simpanPulang(token, oleh, isi));
          toast.success(`Pulang tersimpan · ${isi.length} dari ${daftarPulang.length} barang.`);
        }
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi.");
      }
    });
  }

  return (
    <>
      <section className="kartu p-5">
        <h1 className="text-xl leading-snug font-semibold text-balance">{acara}</h1>
        <p className="pt-1.5 text-base text-muted-foreground">{[tanggal, tempat].filter(Boolean).join(" · ")}</p>
        {tema ? <p className="pt-1 text-base">Tema bunga: {tema}</p> : null}
      </section>

      <section className="kartu p-5">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <UserRound className="size-5 text-primary" /> Siapa yang mengisi?
        </h2>
        {oleh && !ketikNama ? (
          <div className="flex items-center justify-between gap-3 pt-3">
            <p className="text-lg font-semibold">{oleh}</p>
            <Button variant="outline" className="h-11 rounded-full" onClick={() => setOleh("")}>
              Ganti
            </Button>
          </div>
        ) : ketikNama ? (
          <div className="flex gap-2 pt-3">
            <Input autoFocus value={oleh} onChange={(e) => setOleh(e.target.value)} placeholder="Nama kamu" className="h-12 text-base" maxLength={100} />
            <Button className="h-12 rounded-full" onClick={() => (oleh.trim() ? (pilihNama(oleh.trim()), setKetikNama(false)) : toast.error("Tulis nama kamu."))}>
              OK
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 pt-3">
            {orang.map((n) => (
              <Button key={n} variant="outline" className="h-12 rounded-full px-5 text-base" onClick={() => pilihNama(n)}>
                {n}
              </Button>
            ))}
            <Button variant="ghost" className="h-12 rounded-full px-5 text-base" onClick={() => (setOleh(""), setKetikNama(true))}>
              Nama lain
            </Button>
          </div>
        )}
      </section>

      <div role="tablist" aria-label="Langkah" className="grid grid-cols-3 gap-1.5 rounded-[22px] bg-muted p-1.5">
        {(
          [
            ["muat", Truck, "Muat", `${dicentang}/${baris.length}`],
            ["setup", Flower2, "Setup", String(fotoSetup.length)],
            ["pulang", Home, "Pulang", `${dicekPulang}/${daftarPulang.length}`],
          ] as const
        ).map(([nilai, Ikon, label, hitung]) => (
          <button
            key={nilai}
            role="tab"
            aria-selected={langkah === nilai}
            onClick={() => setLangkah(nilai)}
            className={cn(
              "flex h-14 flex-col items-center justify-center rounded-[18px] text-base leading-tight font-medium transition-colors",
              langkah === nilai ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <span className="flex items-center gap-1.5">
              <Ikon className="size-5" /> {label}
            </span>
            <span className="text-xs tabular-nums opacity-70">{hitung}</span>
          </button>
        ))}
      </div>

      {langkah === "muat" ? (
        <section className="flex flex-col gap-5">
          <p className="text-base text-muted-foreground">Ketuk barang yang sudah naik ke mobil.</p>
          {perArea(baris).map((a) => (
            <div key={a.area || "-"} className="flex flex-col gap-2">
              {a.area ? <h3 className="text-base font-semibold">{a.area}</h3> : null}
              {a.baris.map((b) => {
                const n = muat[b.id];
                const ok = n !== null;
                return (
                  <div key={b.id} className={cn("rounded-2xl border bg-card transition-colors", ok && "border-primary/40 bg-primary/[0.04]")}>
                    <button
                      aria-pressed={ok}
                      onClick={() => setMuat((m) => ({ ...m, [b.id]: ok ? null : b.qty }))}
                      className="flex min-h-16 w-full items-center gap-3 p-3.5 text-left"
                    >
                      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full border-2", ok ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>
                        {ok ? <Check className="size-5" strokeWidth={3} /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base leading-snug font-medium">{b.nama}</span>
                        {b.catatan ? <span className="block text-sm text-muted-foreground">{b.catatan}</span> : null}
                        {b.dimuat ? <span className="block text-sm text-muted-foreground">Dimuat {b.dimuat}</span> : null}
                      </span>
                      <span className="shrink-0 text-lg font-semibold tabular-nums">
                        {angka(ok ? n : b.qty)} <span className="text-sm font-normal text-muted-foreground">{b.satuan}</span>
                      </span>
                    </button>
                    {ok && b.qty > 1 ? (
                      kurang.has(b.id) ? (
                        <div className="border-t px-3.5 py-3">
                          <Langkah label="Yang dibawa" nilai={n} maks={b.qty} onUbah={(v) => setMuat((m) => ({ ...m, [b.id]: v }))} />
                        </div>
                      ) : (
                        <button onClick={() => setKurang((s) => new Set(s).add(b.id))} className="w-full border-t px-3.5 py-2.5 text-left text-sm font-medium text-primary">
                          Yang dibawa kurang dari {angka(b.qty)}?
                        </button>
                      )
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      ) : langkah === "setup" ? (
        <section className="flex flex-col gap-4">
          <p className="text-base text-muted-foreground">Sudah selesai ditata? Foto tiap area dari depan, terang, semua meja kelihatan. Foto langsung tersimpan.</p>
          <GaleriFotoSetup
            area={area}
            foto={fotoSetup}
            bolehUbah
            besar
            belumSiap={oleh ? null : "Pilih nama kamu dulu di atas."}
            minta={(n) => mintaUnggahFotoSetup(token, n)}
            simpan={(kunci, a) => simpanFotoSetup(token, oleh, { kunci, area: a })}
            hapus={(id) => hapusFotoSetup(token, id)}
          />
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          {daftarPulang.length ? (
            <p className="text-base text-muted-foreground">Cek barang yang dibawa pulang. Ada yang rusak atau hilang? Foto barangnya.</p>
          ) : (
            <p className="kartu p-5 text-base text-muted-foreground">Belum ada barang yang dimuat. Isi langkah Muat dulu waktu berangkat.</p>
          )}
          {daftarPulang.map((b) => (
            <BarisPulang key={b.id} token={token} b={b} p={pulang[b.id]} onUbah={(isi) => ubahPulang(b.id, isi)} />
          ))}
        </section>
      )}

      {langkah === "setup" ? null : (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <Button className="mx-auto flex h-14 w-full max-w-[480px] rounded-full text-base" onClick={simpan} disabled={menyimpan || (langkah === "pulang" && !daftarPulang.length)}>
            <CircleCheck className="size-5" />
            {menyimpan ? "Menyimpan…" : langkah === "muat" ? `Simpan muat · ${dicentang}/${baris.length}` : `Simpan pulang · ${dicekPulang}/${daftarPulang.length}`}
          </Button>
        </div>
      )}
    </>
  );
}

function BarisPulang({ token, b, p, onUbah }: { token: string; b: Baris; p: Pulang; onUbah: (isi: Partial<Pulang>) => void }) {
  const kamera = useRef<HTMLInputElement>(null);
  const [mengunggah, setMengunggah] = useState(false);
  const dibawa = b.dibawa ?? 0;

  async function tambahFoto(berkas: FileList | null) {
    if (!berkas?.length) return;
    setMengunggah(true);
    try {
      const baru: Foto[] = [];
      for (const f of Array.from(berkas)) {
        const blob = await kecilkanFoto(f);
        const t = bukaHasil(await mintaUnggahFotoPulang(token, blob.size));
        const r = await fetch(t.url, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: blob });
        if (!r.ok) throw new Error("Foto gagal terkirim. Cek sinyal lalu coba lagi.");
        baru.push({ kunci: t.kunci, url: URL.createObjectURL(blob) });
      }
      onUbah({ foto: [...p.foto, ...baru].slice(0, 10) });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Foto gagal terkirim.");
    } finally {
      setMengunggah(false);
      if (kamera.current) kamera.current.value = "";
    }
  }

  return (
    <div className={cn("rounded-2xl border bg-card p-3.5", p.cara === "semua" && "border-primary/40 bg-primary/[0.04]", p.cara === "masalah" && "border-perhatian-garis")}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-base leading-snug font-medium">{b.nama}</p>
        <p className="shrink-0 text-lg font-semibold tabular-nums">
          {angka(dibawa)} <span className="text-sm font-normal text-muted-foreground">{b.satuan}</span>
        </p>
      </div>
      {b.area ? <p className="text-sm text-muted-foreground">{b.area}</p> : null}
      {b.pulang ? <p className="text-sm text-muted-foreground">Dicek {b.pulang}</p> : null}
      <div className="grid grid-cols-2 gap-2 pt-3">
        <Button variant={p.cara === "semua" ? "default" : "outline"} className="h-12 rounded-full text-base" onClick={() => onUbah({ cara: "semua" })}>
          <Check className="size-5" /> Kembali semua
        </Button>
        <Button
          variant="outline"
          className={cn("h-12 rounded-full text-base", p.cara === "masalah" && "border-perhatian-garis bg-perhatian-halus text-perhatian")}
          onClick={() => onUbah({ cara: "masalah" })}
        >
          <AlertTriangle className="size-5" /> Rusak / hilang
        </Button>
      </div>
      {p.cara === "masalah" ? (
        <div className="flex flex-col gap-3 pt-4">
          <Langkah label="Rusak" nilai={p.rusak} maks={dibawa - p.hilang} onUbah={(v) => onUbah({ rusak: v })} />
          <Langkah label="Hilang" nilai={p.hilang} maks={dibawa - p.rusak} onUbah={(v) => onUbah({ hilang: v })} />
          <div className="flex flex-wrap gap-2">
            {p.foto.map((f) => (
              <div key={f.kunci} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- foto R2/blob lokal, tanpa optimasi Next */}
                <img src={f.url} alt="Foto barang rusak atau hilang" className="size-20 rounded-xl border object-cover" />
                <button
                  aria-label="Hapus foto"
                  onClick={() => onUbah({ foto: p.foto.filter((x) => x.kunci !== f.kunci) })}
                  className="absolute -top-2 -right-2 flex size-8 items-center justify-center rounded-full border bg-card shadow-sm"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
            <Button variant="outline" className="h-20 w-24 flex-col gap-1 rounded-xl text-sm" onClick={() => kamera.current?.click()} disabled={mengunggah}>
              <Camera className="size-6" />
              {mengunggah ? "Mengirim…" : "Foto"}
            </Button>
            <input ref={kamera} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => tambahFoto(e.target.files)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Penambah jumlah besar (−/+) — pengganti input angka untuk tim lapangan. */
function Langkah({ label, nilai, maks, onUbah }: { label: string; nilai: number; maks: number; onUbah: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-base font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label={`Kurangi ${label.toLowerCase()}`} className="size-12 rounded-full" disabled={nilai <= 0} onClick={() => onUbah(Math.max(0, nilai - 1))}>
          <Minus className="size-5" />
        </Button>
        <span className="w-12 text-center text-xl font-semibold tabular-nums">{angka(nilai)}</span>
        <Button variant="outline" size="icon" aria-label={`Tambah ${label.toLowerCase()}`} className="size-12 rounded-full" disabled={nilai >= maks} onClick={() => onUbah(Math.min(maks, nilai + 1))}>
          <Plus className="size-5" />
        </Button>
      </div>
    </div>
  );
}
