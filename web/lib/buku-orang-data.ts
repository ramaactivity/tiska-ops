import "server-only";

import { type Orang, namaGrup, type TugasHariItu } from "@/lib/buku-orang";
import { PERAN_TUGAS } from "@/lib/hitung/penugasan";
import { LABEL_PERAN, type Peran } from "@/lib/peran";
import { prisma } from "@/lib/prisma";

/** Semua nama yang bisa dipilih: staf aktif (nama panggilan grup bila ada) + orang tanpa akun yang aktif. */
export async function daftarOrang(): Promise<Orang[]> {
  const [akun, luar] = await Promise.all([
    prisma.users.findMany({
      where: { is_active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true, team_contacts: { select: { name: true, active: true, phone: true, usual_role: true } } },
    }),
    prisma.team_contacts.findMany({ where: { user_id: null, active: true }, orderBy: { name: "asc" } }),
  ]);
  return [
    ...akun.map((u) => ({
      kunci: `u:${u.id}`,
      userId: u.id.toString(),
      nama: namaGrup(u),
      peran: u.team_contacts?.usual_role ?? (Object.hasOwn(PERAN_TUGAS, u.role) ? u.role : null),
      hp: u.team_contacts?.phone ?? null,
      ket: LABEL_PERAN[u.role as Peran] ?? u.role,
    })),
    ...luar.map((c) => ({
      kunci: `c:${c.id}`,
      userId: null,
      nama: c.name,
      peran: c.usual_role,
      hp: c.phone,
      ket: c.note || (c.usual_role ? (PERAN_TUGAS[c.usual_role as keyof typeof PERAN_TUGAS] ?? null) : null) || "Tanpa akun",
    })),
  ].sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

/** Semua penugasan pada satu tanggal (acara klien & antar Ikut Menu Pesta) — bahan cek bentrok. */
export async function tugasHariItu(tanggal: string): Promise<TugasHariItu[]> {
  const baris = await prisma.event_assignments.findMany({
    where: { event_kloters: { date: new Date(`${tanggal}T00:00:00Z`), events: { status: { not: "batal" } } } },
    select: {
      user_id: true,
      person_name: true,
      users: { select: { name: true, team_contacts: { select: { name: true, active: true } } } },
      event_kloters: { select: { no: true, depart_time: true, program_id: true, events: { select: { id: true, name: true, customers: { select: { name: true } } } } } },
    },
  });
  return baris.map((a) => {
    const k = a.event_kloters;
    const e = k.events;
    return {
      idEvent: e.id.toString(),
      judul: k.program_id ? "Antar Ikut Menu Pesta" : e.name && e.name !== "Event" ? e.name : e.customers.name,
      kloter: k.no,
      jam: k.depart_time,
      userId: a.user_id?.toString() ?? null,
      nama: a.users ? namaGrup(a.users) : (a.person_name ?? ""),
    };
  });
}
