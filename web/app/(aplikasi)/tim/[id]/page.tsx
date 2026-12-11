import { CalendarClock, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/ui/intent-link";
import { notFound } from "next/navigation";

import { AvatarOrang } from "@/components/avatar-orang";
import { BagianForm, Halaman, KeadaanKosong } from "@/components/halaman";
import { ChipStatus } from "@/components/lencana-status";
import { SaringStatus } from "@/components/saring-status";
import { Button } from "@/components/ui/button";
import { DialogCuti } from "@/app/(aplikasi)/cuti/dialog-cuti";
import { FormPenyesuaian } from "@/app/(aplikasi)/cuti/form-setelan";
import { dataDialog, ItemCatatan, RingkasSaldo } from "@/app/(aplikasi)/cuti/komponen-cuti";
import { TombolHapusPenyesuaian } from "@/app/(aplikasi)/cuti/tombol-cuti";
import { uraiAvatar } from "@/lib/avatar";
import { aturanCuti, tidakMasukPada } from "@/lib/cuti";
import { PERAN_TUGAS, type PeranTugas } from "@/lib/hitung/penugasan";
import { LABEL_JENIS, labelHariKerja, labelRentang, masaKerja, uraiHariKerja } from "@/lib/hitung/cuti";
import { bacaIzin } from "@/lib/izin";
import { hariIniWib } from "@/lib/kalender";
import { BAGIAN, keTanggalDb, kurangLengkap, teksTanggal } from "@/lib/karyawan";
import { bolehBuka } from "@/lib/navigasi";
import { LABEL_PERAN, type Peran } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";

import { FormProfil } from "./form-profil";

export const metadata: Metadata = { title: "Profil karyawan" };
export const dynamic = "force-dynamic";

/* Profil karyawan (D-259): data diri lengkap + cuti + tugas event, satu halaman bertab. Hanya pemegang menu Tim
   (admin/owner) — KTP & rekening tidak pernah dikirim ke peran lain. */
export default async function HalamanProfil({ params, searchParams }: PageProps<"/tim/[id]">) {
  const sesi = await wajibIzin("tim");
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const sp = await searchParams;
  const userId = BigInt(id);
  const hariIni = hariIniWib();
  const tahun = Number(hariIni.slice(0, 4));

  const akun = await prisma.users.findUnique({
    where: { id: userId },
    select: { id: true, name: true, username: true, avatar: true, gender: true, role: true, is_active: true, employment_type: true, employee_profiles: true, employee_birthdays: true },
  });
  if (!akun) notFound();
  const p = akun.employee_profiles;
  const ikutCuti = Boolean(p?.leave_enabled);
  const tab = sp.tab === "cuti" && ikutCuti ? "cuti" : sp.tab === "tugas" ? "tugas" : "";

  const [aturan, offHariIni, jumlahTugas] = await Promise.all([
    aturanCuti(),
    tidakMasukPada(hariIni, hariIni),
    prisma.event_assignments.count({ where: { user_id: userId, event_kloters: { date: { gte: keTanggalDb(hariIni) } } } }),
  ]);
  const cutiHariIni = offHariIni.find((o) => o.userId === userId);
  const kurang = kurangLengkap(p, Boolean(akun.employee_birthdays));
  const peran = akun.role as Peran;
  const tanggalMasuk = teksTanggal(p?.join_date);

  return (
    <Halaman>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 pb-6">
        <div className="flex min-w-0 items-center gap-4">
          <AvatarOrang pilihan={uraiAvatar(akun.avatar, akun.username, akun.gender)} nama={akun.name} className="size-16 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[1.375rem] font-bold tracking-[-0.02em] text-primary-strong sm:text-[1.875rem]">
              {akun.name}
              {p?.nickname ? <span className="text-lg font-medium text-muted-foreground sm:text-xl"> · {p.nickname}</span> : null}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] text-muted-foreground">
              <span>{p?.job_title || LABEL_PERAN[peran]}</span>
              <span aria-hidden="true">·</span>
              <span>{BAGIAN[peran] ?? "Kantor"}</span>
              <span aria-hidden="true">·</span>
              <span>{akun.employment_type === "freelance" ? "Freelance" : "Karyawan tetap"}</span>
              {tanggalMasuk ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{masaKerja(tanggalMasuk, hariIni)}</span>
                </>
              ) : null}
              {!akun.is_active ? <ChipStatus label="Akun nonaktif" nada="netral" /> : null}
              {cutiHariIni ? <ChipStatus label={`${LABEL_JENIS[cutiHariIni.jenis]} hari ini`} nada="info" /> : null}
            </p>
          </div>
        </div>
        <Button variant="outline" render={<Link href="/pengguna" />}>
          <KeyRound className="size-4" />
          Akun & sandi
        </Button>
      </header>

      {kurang.length ? (
        <p className="mb-5 rounded-[14px] bg-perhatian-halus px-4 py-3 text-[0.9375rem]">
          <b className="font-semibold">Perlu dilengkapi:</b> {kurang.join(", ")}.
        </p>
      ) : null}

      <div className="pb-6">
        <SaringStatus
          parameter="tab"
          pilihan={[
            { nilai: "", label: "Data diri" },
            ...(ikutCuti ? [{ nilai: "cuti", label: "Cuti" }] : []),
            { nilai: "tugas", label: "Tugas event", jumlah: jumlahTugas || undefined },
          ]}
        />
      </div>

      {tab === "" ? (
        <FormProfil
          jatahBawaan={aturan.jatahBawaan}
          nilai={{
            userId: id,
            nickname: p?.nickname ?? "",
            nik: p?.nik ?? "",
            ktp: p?.ktp_no ?? "",
            jabatan: p?.job_title ?? "",
            statusKerja: akun.employment_type === "freelance" ? "freelance" : "tetap",
            tanggalMasuk: tanggalMasuk ?? "",
            hariKerja: uraiHariKerja(p?.work_days),
            ikutCuti,
            jatah: p?.leave_entitlement === null || p?.leave_entitlement === undefined ? "" : String(Number(p.leave_entitlement)),
            hp: p?.phone ?? "",
            alamat: p?.address ?? "",
            daruratNama: p?.emergency_name ?? "",
            daruratHubungan: p?.emergency_relation ?? "",
            daruratHp: p?.emergency_phone ?? "",
            bank: p?.bank_name ?? "",
            rekening: p?.bank_account ?? "",
            atasNama: p?.bank_holder ?? "",
            catatan: p?.notes ?? "",
            lahir: akun.employee_birthdays ? { hari: akun.employee_birthdays.birth_day, bulan: akun.employee_birthdays.birth_month } : null,
            tahunLahir: akun.employee_birthdays?.birth_year ?? null,
          }}
        />
      ) : null}

      {tab === "cuti" ? <TabCuti userId={userId} hariIni={hariIni} tahun={tahun} sendiri={sesi.id === id} pengelola={bolehBuka(sesi.peran, "cuti", await bacaIzin())} /> : null}
      {tab === "tugas" ? <TabTugas userId={userId} hariIni={hariIni} /> : null}
    </Halaman>
  );
}

async function TabCuti({ userId, hariIni, tahun, sendiri, pengelola }: { userId: bigint; hariIni: string; tahun: number; sendiri: boolean; pengelola: boolean }) {
  const [form, riwayat, penyesuaian] = await Promise.all([
    dataDialog(hariIni, userId),
    prisma.leave_requests.findMany({ where: { user_id: userId }, orderBy: { start_date: "desc" }, take: 50 }),
    prisma.leave_adjustments.findMany({ where: { user_id: userId }, orderBy: [{ year: "desc" }, { created_at: "desc" }] }),
  ]);
  const saya = form.peserta[0];
  if (!saya) return null;
  return (
    <div className="flex flex-col gap-5 @container">
      <section className="flex flex-wrap items-start justify-between gap-4 kartu p-5 sm:p-6">
        <RingkasSaldo saldo={saya.saldo[tahun]} besar />
        <div className="flex flex-col items-start gap-2 sm:items-end">
          {pengelola ? <DialogCuti peserta={form.peserta} libur={form.libur} aturan={form.aturan} lain={form.cutiLain} hariIni={hariIni} untuk={sendiri ? userId.toString() : undefined} pengelola={!sendiri} label={sendiri ? "Ajukan cuti" : "Catat cuti"} /> : null}
          <p className="text-sm text-muted-foreground">Hari kerja {labelHariKerja(saya.hariKerja)}</p>
        </div>
      </section>

      <section>
        <h2 className="pb-3 text-lg font-semibold text-primary-strong">Riwayat cuti</h2>
        {riwayat.length ? (
          <ul className="overflow-hidden kartu">
            {riwayat.map((c) => (
              <ItemCatatan key={c.id.toString()} c={c} bolehBatal={pengelola ? "pengelola" : false} hariIni={hariIni} />
            ))}
          </ul>
        ) : (
          <div className="kartu">
            <KeadaanKosong judul="Belum ada catatan cuti" keterangan="Cuti yang diajukan atau dicatat muncul di sini." />
          </div>
        )}
      </section>

      {pengelola ? (
        <BagianForm judul="Penyesuaian saldo" keterangan="Untuk cuti yang sudah terpakai sebelum memakai aplikasi, atau koreksi. Alasan wajib supaya angkanya bisa dicocokkan.">
          {penyesuaian.length ? (
            <ul className="overflow-hidden rounded-[14px] border border-border">
              {penyesuaian.map((a) => (
                <li key={a.id.toString()} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border-row px-4 py-3 last:border-0">
                  <span className="w-14 font-mono text-sm">{a.year}</span>
                  <span className="w-20 font-mono font-semibold tabular-nums">
                    {Number(a.days) > 0 ? "+" : ""}
                    {String(Number(a.days)).replace(".", ",")} hari
                  </span>
                  <span className="min-w-0 flex-1 text-[0.9375rem]">{a.reason}</span>
                  <TombolHapusPenyesuaian id={a.id.toString()} />
                </li>
              ))}
            </ul>
          ) : null}
          <FormPenyesuaian userId={userId.toString()} tahun={tahun} />
        </BagianForm>
      ) : null}
    </div>
  );
}

async function TabTugas({ userId, hariIni }: { userId: bigint; hariIni: string }) {
  const dari = new Date(keTanggalDb(hariIni).getTime() - 30 * 86_400_000);
  const tugas = await prisma.event_assignments.findMany({
    where: { user_id: userId, event_kloters: { date: { gte: dari } } },
    orderBy: { event_kloters: { date: "desc" } },
    take: 60,
    select: { id: true, role: true, event_kloters: { select: { date: true, depart_time: true, no: true, events: { select: { id: true, name: true, venue: true, customers: { select: { name: true } } } } } } },
  });
  if (!tugas.length)
    return (
      <div className="kartu">
        <KeadaanKosong judul="Tidak ada tugas event 30 hari terakhir" keterangan="Penugasan dibuat dari halaman Event → Kloter & tim." />
      </div>
    );
  return (
    <ul className="overflow-hidden kartu">
      {tugas.map((t) => {
        const tgl = teksTanggal(t.event_kloters.date)!;
        const ev = t.event_kloters.events;
        return (
          <li key={t.id.toString()} className="flex flex-col gap-1 border-b border-border-row px-4 py-3.5 last:border-0 sm:flex-row sm:items-center sm:gap-5">
            <span className="flex w-52 shrink-0 items-center gap-2 font-mono text-sm">
              <CalendarClock className="size-4 text-subtle-foreground" strokeWidth={1.75} aria-hidden="true" />
              {labelRentang(tgl, tgl)} · {t.event_kloters.depart_time}
            </span>
            <Link href={`/event/${ev.id}`} className="min-w-0 flex-1 font-medium hover:underline">
              {ev.venue || ev.customers.name}
              <span className="font-normal text-muted-foreground"> · {ev.customers.name} · kloter {t.event_kloters.no}</span>
            </Link>
            <span className="text-sm text-muted-foreground">{PERAN_TUGAS[t.role as PeranTugas] ?? t.role}</span>
            {tgl >= hariIni ? <ChipStatus label="Akan datang" nada="info" /> : null}
          </li>
        );
      })}
    </ul>
  );
}
