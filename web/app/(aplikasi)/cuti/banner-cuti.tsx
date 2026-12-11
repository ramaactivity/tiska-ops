import Link from "@/components/ui/intent-link";

import { ORANG_ASLI, tidakMasukPada } from "@/lib/cuti";
import { gabungNama } from "@/lib/hitung/cuti";
import { hariIniWib } from "@/lib/kalender";
import { prisma } from "@/lib/prisma";

/** Dashboard (D-259): siapa tidak masuk hari ini & besok + pengajuan menunggu. Tidak ada apa-apa = tidak tampil. */
export async function BannerCuti() {
  const hariIni = hariIniWib();
  const besok = new Date(Date.parse(`${hariIni}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const [off, menunggu] = await Promise.all([tidakMasukPada(hariIni, besok), prisma.leave_requests.count({ where: { status: "menunggu", users: ORANG_ASLI } })]);
  const hari = off.filter((o) => o.tanggal.includes(hariIni)).map((o) => `${o.nama}${o.setengah ? " (½)" : ""}`);
  const esok = off.filter((o) => o.tanggal.includes(besok) && !o.tanggal.includes(hariIni)).map((o) => o.nama);
  if (!hari.length && !esok.length && !menunggu) return null;
  return (
    <Link href={menunggu ? "/cuti?tab=perlu" : "/cuti?tab=kalender"} className="mb-4 flex items-start justify-between gap-3 kartu p-4 text-sm hover:bg-muted/30">
      <span className="flex flex-col gap-0.5">
        {hari.length ? (
          <span>
            <span className="font-medium">Tidak masuk hari ini: </span>
            <b>{gabungNama(hari)}</b>
          </span>
        ) : null}
        {esok.length ? (
          <span>
            <span className="font-medium">Besok: </span>
            {gabungNama(esok)}
          </span>
        ) : null}
        {menunggu ? <span className="text-perhatian">{menunggu} pengajuan cuti menunggu persetujuan</span> : null}
      </span>
      <span className="shrink-0 text-primary underline">Buka</span>
    </Link>
  );
}
