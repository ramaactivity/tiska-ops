import { ChipStatus, type Nada } from "@/components/lencana-status";
import { ORANG_ASLI, saldoPeserta } from "@/lib/cuti";
import {
  angkaHari,
  IZIN_KHUSUS,
  type JenisCuti,
  LABEL_JENIS,
  LABEL_STATUS,
  labelRentang,
  labelTanggalPanjang,
  mulaiBerhak,
  type SaldoCuti,
  type StatusCuti,
} from "@/lib/hitung/cuti";
import { keTanggalDb, teksTanggal } from "@/lib/karyawan";
import { prisma } from "@/lib/prisma";

import type { CutiLain, PesertaForm } from "./dialog-cuti";
import { TombolBatalCuti } from "./tombol-cuti";

export const NADA_STATUS: Record<StatusCuti, Nada> = { menunggu: "perhatian", disetujui: "lunas", ditolak: "tempo", dibatalkan: "netral" };

/** Data untuk DialogCuti: peserta (+saldo tahun ini & depan) dan cuti orang lain untuk peringatan bentrok. */
export async function dataDialog(hariIni: string, userId?: bigint) {
  const tahun = Number(hariIni.slice(0, 4));
  const [kini, depan, lain] = await Promise.all([
    saldoPeserta(tahun, hariIni, userId),
    saldoPeserta(tahun + 1, hariIni, userId),
    prisma.leave_requests.findMany({
      where: { status: { in: ["menunggu", "disetujui"] }, end_date: { gte: keTanggalDb(hariIni) }, users: { ...ORANG_ASLI, employee_profiles: { leave_enabled: true } } },
      select: { user_id: true, start_date: true, end_date: true, users: { select: { name: true, employee_profiles: { select: { nickname: true } } } } },
    }),
  ]);
  const peserta: PesertaForm[] = kini.daftar.map((d) => ({
    id: d.profil.user_id.toString(),
    nama: d.profil.users.name,
    hariKerja: d.peserta.hariKerja,
    berhak: d.peserta.tanggalMasuk ? mulaiBerhak(d.peserta.tanggalMasuk) : null,
    saldo: { [tahun]: d.saldo, [tahun + 1]: depan.daftar.find((x) => x.profil.user_id === d.profil.user_id)!.saldo },
  }));
  const cutiLain: CutiLain[] = lain.map((l) => ({
    userId: l.user_id.toString(),
    nama: l.users.employee_profiles?.nickname || l.users.name,
    mulai: teksTanggal(l.start_date)!,
    selesai: teksTanggal(l.end_date)!,
  }));
  return { peserta, cutiLain, aturan: kini.aturan, libur: kini.libur };
}

/**
 * Ringkasan saldo — Peak-End: satu angka besar (sisa) yang dicari orang, rinciannya kecil di bawah dan hanya
 * yang tidak nol (Miller: ±4 kelompok).
 */
export function RingkasSaldo({ saldo, besar = false }: { saldo: SaldoCuti; besar?: boolean }) {
  const rinci: [string, number][] = (
    [
      ["Jatah", saldo.jatah],
      ["Sisa tahun lalu", saldo.bawaan],
      ["Penyesuaian", saldo.penyesuaian],
      ["Terpakai", saldo.terpakai],
      ["Cuti bersama", saldo.cutiBersama],
      ["Hangus", saldo.hangus],
    ] as [string, number][]
  ).filter(([label, n]) => n !== 0 || label === "Jatah");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={besar ? "font-mono text-[2.5rem] font-bold leading-none tracking-[-0.02em] text-primary-strong" : "font-mono text-[1.75rem] font-bold leading-none text-primary-strong"}>
          {angkaHari(saldo.sisa).replace(" hari", "")}
        </span>
        <span className="text-[0.9375rem] text-muted-foreground">hari sisa cuti {saldo.tahun}</span>
        {saldo.menunggu ? <ChipStatus label={`${angkaHari(saldo.menunggu)} menunggu`} nada="perhatian" /> : null}
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {rinci.map(([label, n]) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-mono font-semibold tabular-nums">{label === "Penyesuaian" && n > 0 ? "+" : ""}{String(n).replace(".", ",")}</dd>
          </div>
        ))}
      </dl>
      {saldo.bawaanTersisa > 0 ? (
        <p className="text-sm text-perhatian">
          {angkaHari(saldo.bawaanTersisa)} sisa tahun lalu hangus kalau tidak dipakai sampai {labelTanggalPanjang(saldo.bawaSampai)}.
        </p>
      ) : null}
    </div>
  );
}

export type BarisCatatan = {
  id: bigint;
  type: string;
  special_kind: string | null;
  start_date: Date;
  end_date: Date;
  half_day: boolean;
  days: { toString(): string };
  reason: string | null;
  status: string;
  decision_note: string | null;
  nama?: string;
};

/** Satu baris catatan cuti — dipakai Cuti saya, profil karyawan, dan tab Catatan. */
export function ItemCatatan({ c, bolehBatal, hariIni }: { c: BarisCatatan; bolehBatal: "pemohon" | "pengelola" | false; hariIni: string }) {
  const mulai = teksTanggal(c.start_date)!;
  const status = c.status as StatusCuti;
  const izin = IZIN_KHUSUS.find((i) => i.nilai === c.special_kind)?.label;
  const bisaBatal =
    bolehBatal === "pengelola" ? status === "menunggu" || status === "disetujui" : bolehBatal === "pemohon" && (status === "menunggu" || (status === "disetujui" && mulai > hariIni));
  return (
    <li className="flex flex-col gap-2 border-b border-border-row px-4 py-3.5 last:border-0 sm:flex-row sm:items-center sm:gap-5">
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {c.nama ? <span className="text-primary-strong">{c.nama} · </span> : null}
          {LABEL_JENIS[c.type as JenisCuti]}
          {izin ? <span className="font-normal text-muted-foreground"> · {izin}</span> : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {labelRentang(mulai, teksTanggal(c.end_date)!)}
          {c.half_day ? " · setengah hari" : ""}
          {c.reason ? ` · ${c.reason}` : ""}
        </p>
        {c.decision_note ? <p className="text-sm text-muted-foreground">Catatan penyetuju: “{c.decision_note}”</p> : null}
      </div>
      {/* HP: hari, status, dan tombol satu baris; desktop: tiga kolom sejajar antarbaris. */}
      <div className="flex items-center gap-3 sm:contents">
        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums sm:w-20 sm:text-right">{angkaHari(Number(c.days))}</span>
        <span className="shrink-0 sm:w-[11.5rem]">
          <ChipStatus label={LABEL_STATUS[status]} nada={NADA_STATUS[status]} />
        </span>
        <span className="ml-auto shrink-0 sm:ml-0 sm:w-[8.5rem] sm:text-right">{bisaBatal ? <TombolBatalCuti id={c.id.toString()} /> : null}</span>
      </div>
    </li>
  );
}
