import { BingkaiTabel, Td, Th } from "@/components/halaman";
import type { KlikWa } from "@/lib/seo";

const angka = (n: number) => new Intl.NumberFormat("id-ID").format(n);
const tglPendek = (d: Date) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(d);

/** Klik tombol WhatsApp di website (data dari website /api/wa-klik), per hari + per tombol + per halaman. */
export function KlikWhatsApp({ data, hari, keterangan }: { data: KlikWa; hari: string; keterangan: string }) {
  const perTanggal = new Map(data.perHari.map((d) => [d.tanggal, d.klik]));
  const akhir = new Date(`${hari}T12:00:00+07:00`).getTime();
  const hariHari = Array.from({ length: data.hari }, (_, i) => {
    const d = new Date(akhir - (data.hari - 1 - i) * 86_400_000);
    const tanggal = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
    return { d, klik: perTanggal.get(tanggal) ?? 0 };
  });
  const tertinggi = Math.max(0, ...hariHari.map((h) => h.klik));
  const puncak = Math.max(1, tertinggi);
  const tglSingkat = (d: Date) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(d);

  return (
    <div className="mt-4 flex flex-col gap-6">
      <div className="grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-end">
        <div>
          <p className="font-mono text-4xl font-semibold tabular-nums text-primary-strong">{angka(data.kini)}</p>
          <p className="text-sm text-muted-foreground">klik · {keterangan}</p>
        </div>
        <div>
          <div className="flex h-28 items-end gap-[3px]" role="img" aria-label={`Klik WhatsApp per hari, ${data.hari} hari terakhir`}>
            {hariHari.map((h) => (
              <div
                key={h.d.toISOString()}
                title={`${tglPendek(h.d)}: ${angka(h.klik)} klik`}
                className={h.klik ? "flex-1 rounded-t-sm bg-primary/70" : "flex-1 rounded-t-sm bg-muted"}
                style={{ height: h.klik ? `${Math.max(6, (h.klik / puncak) * 100)}%` : "3px" }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>{tglSingkat(hariHari[0].d)}</span>
            <span>tertinggi {angka(tertinggi)} klik/hari</span>
            <span>Hari ini</span>
          </div>
        </div>
      </div>
      {data.kini > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <TabelKlik judul="Tombol" baris={data.tombol} />
          <TabelKlik judul="Halaman" baris={data.halaman} />
        </div>
      )}
    </div>
  );
}

function TabelKlik({ judul, baris }: { judul: string; baris: KlikWa["tombol"] }) {
  return (
    <BingkaiTabel>
      <table className="w-full">
        <thead className="border-b">
          <tr><Th>{judul}</Th><Th className="text-right">Klik</Th></tr>
        </thead>
        <tbody className="divide-y">
          {baris.map((b) => (
            <tr key={b.kunci}>
              <Td className="max-w-[320px] truncate text-sm">{b.kunci || "(tanpa label)"}</Td>
              <Td className="text-right font-mono text-sm">{angka(b.klik)}</Td>
            </tr>
          ))}
        </tbody>
      </table>
    </BingkaiTabel>
  );
}
