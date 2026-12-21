import { format } from "date-fns";

import { namaIsiBersih } from "@/lib/hitung/urutan-isi";
import type { OrderLayar } from "@/lib/pesanan-dapur";
import { totalMasak } from "@/lib/po-gabungan";
import { NAVY } from "@/lib/warna-dokumen";

/* ==========================================================================
   PO TO KITCHEN GABUNGAN (docs/28 M4) — satu lembar untuk semua pesanan satu
   tanggal: total masak bersama dulu, lalu blok per pemesan. Sumbernya sama
   dengan TV dapur (lib/pesanan-dapur), jadi TIDAK ADA angka uang di sini.
   Dikirim sebagai gambar bersama pesan Jadwal Persiapan.
   ========================================================================== */

const sel = "border border-[#999] px-2 py-1 align-top";

export function DokumenPoGabungan({ judulTanggal, pesanan }: { judulTanggal: string; pesanan: OrderLayar[] }) {
  // Satu pesanan: total hanya mengulang isinya.
  const total = pesanan.length > 1 ? totalMasak(pesanan) : [];
  return (
    <div className="text-[13px] leading-[1.5] text-black">
      <div className="mb-3 flex items-end justify-between gap-4 border-b-2 border-black pb-2">
        <div>
          <div className="text-[20px] font-bold tracking-wide">PO TO KITCHEN — {judulTanggal.toUpperCase()}</div>
          <div className="text-[12px] text-[#555]">Tiska Catering · gabungan {pesanan.length} pesanan</div>
        </div>
        <div className="text-right text-[11px] text-[#555]">Dicetak {format(new Date(), "dd/MM/yyyy HH:mm")}</div>
      </div>

      {pesanan.length === 0 ? <p className="py-8 text-center text-[15px]">Belum ada pesanan di tanggal ini.</p> : null}

      {total.length ? (
        <div className="mb-4 break-inside-avoid">
          <div className="mb-1 text-[15px] font-bold">Total semua pesanan</div>
          <table className="w-full border-collapse">
            <tbody>
              {total.map((t) => (
                <tr key={`${t.nama}|${t.satuan}`}>
                  <td className={`${sel} text-[15px] font-semibold`}>{t.nama}</td>
                  <td className={`${sel} w-[22%] text-right text-[15px] font-bold tabular-nums`}>
                    {t.n.toLocaleString("id-ID")} {t.satuan}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {pesanan.map((p, n) => (
        <div key={p.id} className="mb-4 break-inside-avoid border-2 border-black">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 bg-[#eee] px-2.5 py-1.5">
            <div className="text-[16px] font-bold">
              {n + 1}. {p.nama}
            </div>
            <div className="text-[14px] font-semibold">
              {[p.jamTeks ?? p.jam, ...p.kloter.map((k) => `kloter ${k.no} brkt ${k.jam}`)].filter(Boolean).join(" · ") || "jam belum ada"}
            </div>
          </div>
          <div className="px-2.5 py-2">
            {p.tempat ? <div className="text-[12px] text-[#555]">{p.tempat}</div> : null}
            {p.catatanDapur ? (
              <div className="my-1.5 border border-black p-2 text-[14px] font-semibold whitespace-pre-line">{p.catatanDapur}</div>
            ) : null}
            {p.items.map((it, k) => (
              <div key={`${k}-${it.nama}`} className="mt-1.5">
                <div className="text-[15px] font-bold" style={{ color: NAVY }}>
                  {it.nama}
                  {it.jumlah ? <span className="text-black"> = {it.jumlah}</span> : null}
                </div>
                {it.isi.map((isi, m) => (
                  <div key={`${m}-${isi}`} className="ml-4 text-[14px]">
                    {m + 1}. {namaIsiBersih(isi)}
                    {it.ket?.[isi] ? <b className="ml-1">{it.ket[isi]}</b> : null}
                  </div>
                ))}
                {it.catatan.map((c) => (
                  <div key={c} className="ml-4 text-[13px] whitespace-pre-line italic">
                    {c}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
