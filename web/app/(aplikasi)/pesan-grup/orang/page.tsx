import { BookUser } from "lucide-react";
import type { Metadata } from "next";

import { Halaman, KepalaHalaman } from "@/components/halaman";
import { LABEL_PERAN, type Peran } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { wajibIzin } from "@/lib/rbac";

import { BukuOrang, type BarisOrang } from "./buku-orang";

export const metadata: Metadata = { title: "Buku Orang" };
export const dynamic = "force-dynamic";

/* Buku Orang (docs/28 M2): nama panggilan staf di grup + orang tanpa akun (DW, freelance, vendor). */
export default async function HalamanBukuOrang() {
  await wajibIzin("pesan-grup");
  const [akun, luar] = await Promise.all([
    prisma.users.findMany({ where: { is_active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, role: true, team_contacts: true } }),
    prisma.team_contacts.findMany({ where: { user_id: null, active: true }, orderBy: { name: "asc" } }),
  ]);
  const baris: BarisOrang[] = [
    ...luar.map((c) => ({ id: `c:${c.id}`, nama: c.name, namaAkun: null, peranAkun: null, hp: c.phone ?? "", peran: c.usual_role ?? "", catatan: c.note ?? "", panggilan: true })),
    ...akun.map((u) => {
      const c = u.team_contacts?.active ? u.team_contacts : null;
      return {
        id: `u:${u.id}`,
        nama: c?.name ?? u.name,
        namaAkun: u.name,
        peranAkun: LABEL_PERAN[u.role as Peran] ?? u.role,
        hp: c?.phone ?? "",
        peran: c?.usual_role ?? "",
        catatan: c?.note ?? "",
        panggilan: Boolean(c),
      };
    }),
  ];
  return (
    <Halaman>
      <KepalaHalaman
        judul="Buku Orang"
        ikon={BookUser}
        keterangan="Nama-nama yang biasa ditugaskan atau disebut di grup WA. Tinggal pilih di Pesan Grup dan tab Tim event — tidak perlu mengetik ulang."
      />
      <BukuOrang baris={baris} />
    </Halaman>
  );
}
