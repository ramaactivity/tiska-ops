import "server-only";

import { namaGrup } from "./buku-orang";
import { KEPERLUAN, type Keperluan, type Pemakaian } from "./jadwal-mobil";
import { prisma } from "./prisma";

const keDb = (t: string) => new Date(`${t}T00:00:00Z`);
const teks = (d: Date) => d.toISOString().slice(0, 10);
const judulEvent = (e: { name: string | null; customers: { name: string } }) =>
  e.name && e.name !== "Event" ? `${e.customers.name} · ${e.name}` : e.customers.name;

/**
 * Semua pemakaian mobil yang menyentuh rentang [dari, sampai] (D-277): kloter tab Tim & kirim + jadwal halaman
 * Kendaraan. Dilihat lintas semua acara — yang penting tahu mobilnya sudah terpakai. Tanpa harga apa pun.
 */
export async function bacaPemakaian(dari: string, sampai: string): Promise<Pemakaian[]> {
  const rentang = { gte: keDb(dari), lte: keDb(sampai) };
  const [kloter, jadwal] = await Promise.all([
    prisma.event_kloters.findMany({
      where: { date: rentang, events: { status: { not: "batal" } }, event_assignments: { some: { vehicle_id: { not: null } } } },
      select: {
        date: true,
        no: true,
        depart_time: true,
        program_id: true,
        events: { select: { id: true, name: true, customers: { select: { name: true } } } },
        event_assignments: {
          where: { vehicle_id: { not: null } },
          orderBy: { sort: "asc" },
          select: { vehicle_id: true, role: true, person_name: true, users: { select: { name: true, team_contacts: { select: { name: true, active: true } } } } },
        },
      },
    }),
    prisma.vehicle_bookings.findMany({
      where: { date: { lte: keDb(sampai) }, OR: [{ end_date: null, date: { gte: keDb(dari) } }, { end_date: { gte: keDb(dari) } }] },
      orderBy: [{ date: "asc" }, { start_time: "asc" }],
    }),
  ]);

  const idEvent = [...new Set(jadwal.flatMap((j) => (j.event_id ? [j.event_id] : [])))];
  const idSupir = [...new Set(jadwal.flatMap((j) => (j.driver_user_id ? [j.driver_user_id] : [])))];
  const [event, supir] = await Promise.all([
    idEvent.length
      ? prisma.events.findMany({ where: { id: { in: idEvent } }, select: { id: true, name: true, status: true, customers: { select: { name: true } } } })
      : [],
    idSupir.length
      ? prisma.users.findMany({ where: { id: { in: idSupir } }, select: { id: true, name: true, team_contacts: { select: { name: true, active: true } } } })
      : [],
  ]);
  const petaEvent = new Map(event.map((e) => [e.id.toString(), e]));
  const petaSupir = new Map(supir.map((u) => [u.id.toString(), namaGrup(u)]));

  const dariKloter = kloter.flatMap((k) => {
    const sudah = new Set<string>();
    return k.event_assignments.flatMap((a): Pemakaian[] => {
      const id = a.vehicle_id!.toString();
      if (sudah.has(id)) return [];
      sudah.add(id);
      // Penanggung mobil: driver di mobil itu bila ada, selain itu orang pertama yang naik.
      const s = k.event_assignments.find((x) => x.vehicle_id === a.vehicle_id && x.role === "driver") ?? a;
      const t = teks(k.date);
      return [
        {
          kunci: `k${k.events.id}-${t}-${k.no}-${id}`,
          idMobil: id,
          jenis: "kloter",
          dari: t,
          sampai: t,
          jamMulai: k.depart_time || null,
          jamSelesai: null,
          judul: k.program_id ? "Antar Ikut Menu Pesta" : judulEvent(k.events),
          supir: s.users ? namaGrup(s.users) : s.person_name,
          href: k.program_id ? `/ikut-menu-pesta/${k.program_id}` : `/event/${k.events.id}?tab=tim`,
          kloter: k.no,
          idEvent: k.program_id ? null : k.events.id.toString(),
          idJadwal: null,
        },
      ];
    });
  });

  const dariJadwal = jadwal.flatMap((j): Pemakaian[] => {
    const e = j.event_id ? petaEvent.get(j.event_id.toString()) : undefined;
    if (e?.status === "batal") return [];
    const jenis = j.purpose as Keperluan;
    const judul = [e ? judulEvent(e) : null, j.title].filter(Boolean).join(" · ") || KEPERLUAN[jenis];
    return [
      {
        kunci: `j${j.id}`,
        idMobil: j.vehicle_id.toString(),
        jenis,
        dari: teks(j.date),
        sampai: teks(j.end_date ?? j.date),
        jamMulai: j.start_time,
        jamSelesai: j.end_time,
        judul,
        supir: (j.driver_user_id ? petaSupir.get(j.driver_user_id.toString()) : null) ?? j.driver_name,
        href: `/kendaraan?jadwal=${j.id}&hari=${teks(j.date)}`,
        kloter: null,
        idEvent: j.event_id?.toString() ?? null,
        idJadwal: j.id.toString(),
      },
    ];
  });

  return [...dariKloter, ...dariJadwal];
}

export async function daftarMobilAktif() {
  const m = await prisma.vehicles.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, plate: true } });
  return m.map((v) => ({ id: v.id.toString(), nama: v.name, pelat: v.plate }));
}
