import { prisma } from "@/lib/prisma";

/**
 * Alat milik Tiska yang sudah dipakai event lain di tanggal yang sama (D-089 + D-278): baris Peralatan event yang belum
 * kembali + baris Dekor "Milik Tiska". Dipakai tab Dekor dan bagian Peralatan supaya sisa stoknya satu hitungan.
 */
export async function alatDipakaiLain(tanggal: Date | null, kecualiEvent: bigint): Promise<Map<string, number>> {
  if (!tanggal) return new Map();
  const [alat, dekor] = await Promise.all([
    prisma.event_equipment.groupBy({
      by: ["equipment_id"],
      where: { event_id: { not: kecualiEvent }, equipment_id: { not: null }, status: { in: ["rencana", "keluar"] }, events: { first_date: tanggal } },
      _sum: { qty: true },
    }),
    prisma.event_decor.groupBy({
      by: ["equipment_id"],
      where: { event_id: { not: kecualiEvent }, equipment_id: { not: null }, source: "milik", events: { first_date: tanggal, status: { not: "batal" } } },
      _sum: { qty: true },
    }),
  ]);
  const hasil = new Map<string, number>();
  for (const g of [...alat, ...dekor]) {
    const id = g.equipment_id!.toString();
    hasil.set(id, (hasil.get(id) ?? 0) + Number(g._sum.qty ?? 0));
  }
  return hasil;
}
