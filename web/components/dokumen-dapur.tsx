import { namaIsiBersih } from "@/lib/hitung/urutan-isi";
import { format } from "date-fns";

import { barisTabelDokumen, type ItemCetak } from "@/lib/baris-cetak";
import { jumlahHariAcara, ringkasTanggalAcara } from "@/lib/tanggal";
import { kenaSorot, type SorotRevisi } from "@/lib/riwayat-pesan";
import { NAVY } from "@/lib/warna-dokumen";

/* ==========================================================================
   PO TO KITCHEN

   Lembar kerja untuk dapur dan pengantaran: apa yang dimasak, berapa
   banyak, untuk siapa, kapan, dan diantar ke mana.

   TIDAK ADA SATU PUN ANGKA UANG DI SINI, dan itu bukan sekadar supaya
   lembarnya ringkas. Lembar ini beredar di dapur, ikut dibawa pengantar,
   dan tidak jarang tertinggal di tempat acara — di tangan tamu, pengelola
   gedung, atau vendor lain. Harga jual yang ikut terbaca di situ adalah
   kebocoran yang tidak bisa ditarik kembali.

   Daftar menunya disusun oleh lib/baris-cetak.ts, modul yang sama yang
   dipakai dokumen untuk customer. Dengan begitu dapur dan customer tidak
   pernah memegang daftar item yang berbeda — hanya kolom harganya yang
   tidak ikut digambar di sini.
   ========================================================================== */

/**
 * Nama yang dipakai lembar dapur.
 *
 * SENGAJA BERBEDA dari nama di pengaturan perusahaan. Yang tercetak di
 * quotation dan invoice adalah nama badan hukumnya, karena dokumen itu
 * dasar penagihan. Lembar ini tidak pernah keluar sebagai tagihan; yang
 * dikenali dapur dan pengantar adalah nama dagangnya.
 *
 * Ditulis di sini, bukan diambil dari pengaturan perusahaan, justru supaya
 * mengubah nama di sana TIDAK ikut mengubah yang ini — dan sebaliknya.
 */
const NAMA_DAPUR = "Tiska Catering";

export type IsiDapur = {
  nomor: string;
  labelNomor: string;
  revisi?: number;

  pemesan: string;
  alamat: string | null;
  kontak: { nama: string | null; telepon: string | null };

  acara: {
    tanggal: Date[];
    jenis: string | null;
    jam: string | null;
    venue: string | null;
    pesanan?: string | null;
    tamu: number | null;
  };

  baris: ItemCetak[];
  catatan: string | null;
  /** Catatan untuk dapur & tim (D-212): request klien, porsi per area — dicetak paling atas, sebelum menu. */
  catatanDapur?: string | null;
};

/** `sorot` (docs/28 M4): PO yang dikirim bersama pesan UPDATE — cap REVISI ke-n, baris yang berubah diberi latar kuning. */
export function DokumenDapur({ isi, sorot = null }: { isi: IsiDapur; sorot?: SorotRevisi | null }) {
  const tanggalAcara = ringkasTanggalAcara(isi.acara.tanggal);
  const hariAcara = jumlahHariAcara(isi.acara.tanggal);

  return (
    <div className="text-[13px] leading-[1.5] text-black">
      <div className="mb-3 flex items-end justify-between gap-4 border-b-2 border-black pb-2">
        <div>
          <div className="text-[18px] font-bold tracking-wide">PO TO KITCHEN</div>
          <div className="text-[11px] text-[#555]">{NAMA_DAPUR}</div>
        </div>
        <div className="text-right text-[11px]">
          <div>
            <b>{isi.labelNomor}:</b> {isi.nomor}
            {isi.revisi && isi.revisi > 0 ? (
              <span className="font-bold"> (Revisi {isi.revisi})</span>
            ) : null}
          </div>
          <div className="text-[#555]">Dicetak {format(new Date(), "dd/MM/yyyy HH:mm")}</div>
        </div>
      </div>

      {sorot ? (
        <div className="mb-3 border-2 border-black bg-[#fff3b0] px-3 py-1.5 text-[16px] font-bold">
          REVISI ke-{sorot.ke} — baris yang berubah ditandai kuning
        </div>
      ) : null}

      {/* Keterangan acara. Ditulis besar dan berjarak, sebab lembar ini
          dibaca sambil berdiri dan sambil mengerjakan hal lain. */}
      <table className="mb-3 w-full border-collapse">
        <tbody>
          <Baris label="Pemesan" nilai={isi.pemesan} tebal />
          <Baris label="Alamat" nilai={isi.alamat || "-"} />
          <Baris
            label="Tanggal Acara"
            nilai={tanggalAcara ?? "-"}
            tebal
            sampingLabel="Day"
            samping={hariAcara > 0 ? `${hariAcara} hari` : "-"}
          />
          <Baris label="Nama Acara" nilai={isi.acara.jenis || "-"} />
          <Baris
            label="Jam Pengiriman"
            nilai={isi.acara.jam || "-"}
            tebal
            sampingLabel="Jumlah Tamu"
            samping={isi.acara.tamu ? `${isi.acara.tamu} orang` : "-"}
          />
          {/* Lokasi dan kontak tidak diminta, tetapi lembar yang dibawa
              pengantar tanpa keduanya memaksa orangnya menelepon kantor
              untuk menanyakan ke mana dan kepada siapa. */}
          <Baris label={isi.acara.pesanan === "retail" ? "Alamat kirim" : "Lokasi"} nilai={isi.acara.venue || "-"} />
          <Baris
            label="Kontak"
            nilai={
              [isi.kontak.nama, isi.kontak.telepon].filter(Boolean).join(" · ") || "-"
            }
          />
        </tbody>
      </table>

      {/* D-212: dibaca sebelum memasak — kotak tebal di atas daftar menu. */}
      {isi.catatanDapur?.trim() ? (
        <div className="mb-3 border-2 border-black p-2.5 break-inside-avoid">
          <div className="text-[13px] font-bold tracking-wide uppercase">Catatan untuk dapur &amp; tim</div>
          <div className="mt-1 text-[14px] font-semibold whitespace-pre-line">{isi.catatanDapur.trim()}</div>
        </div>
      ) : null}

      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-[#eee]">
            <Th lebar="6%">No</Th>
            <Th>Menu</Th>
            <Th lebar="8%" tengah>
              Day
            </Th>
            <Th lebar="9%" tengah>
              Qty
            </Th>
            <Th lebar="9%" tengah>
              Pax
            </Th>
            <Th lebar="13%" tengah>
              Vol.
            </Th>
          </tr>
        </thead>
        <tbody>
          {barisTabelDokumen(isi.baris.filter((b) => b.jenis !== "alat")).map((b) =>
            // Total kelompok adalah angka uang. Dibuang di sini, bukan
            // digambar kosong: baris total tanpa angkanya hanya menimbulkan
            // pertanyaan di dapur.
            b.jenis === "totalKelompok" ? null : (
              <tr key={b.kunci} className={`break-inside-avoid ${kenaSorot(b.nama, sorot) ? "bg-[#fff3b0]" : ""}`}>
                <Td tengah>{b.nomor}</Td>
                <Td>
                  {b.menjorok ? (
                    <span className="ml-4">{b.nama}</span>
                  ) : (
                    <span className="text-[15px] font-bold" style={{ color: NAVY }}>
                      {b.nama}
                    </span>
                  )}
                  {b.sesi ? <div className="text-[12px] font-semibold">{b.sesi}</div> : null}
                  {/* Catatan menu (D-208) — dapur ikut membaca, mis. "Completed with Fresh Lemon, Sugar & Creamer". */}
                  {b.catatan ? <div className="text-[12px] whitespace-pre-line italic">{b.catatan}</div> : null}
                  {b.rincian.length > 0 ? (
                    <div className="mt-0.5">
                      {/* Jumlah dan pax-nya ikut ditulis — tanpa angka itu
                          lembarnya tidak bisa dipakai memasak. Isi paket
                          hitam 12px (dibaca sambil memasak), nama menu
                          navy: aturan lib/warna-dokumen (D-106). */}
                      {b.rincian.map((r, k) => (
                        // Isi bernama kembar ("Nasi Goreng Smoked Beef" dua kali, INV-2026-0071) → kunci urutan + nama.
                        <div key={`${k}-${r.nama}`} className={`ml-4 flex gap-1 text-[14px] ${kenaSorot(namaIsiBersih(r.nama), sorot) ? "bg-[#fff3b0]" : ""}`}>
                          <span className="shrink-0 tabular-nums">{k + 1}.</span>
                          <span>
                            {namaIsiBersih(r.nama)}
                            {r.keterangan ? <b className="ml-1">{r.keterangan}</b> : null}
                            {r.catatan ? <span className="block whitespace-pre-line italic">{r.catatan}</span> : null}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Td>
                <Td tengah>{b.hari}</Td>
                <Td tengah tebal>
                  <span className="text-[15px]">{b.qty}</span>
                </Td>
                <Td tengah tebal>
                  <span className="text-[15px]">{b.pax}</span>
                </Td>
                <Td tengah>{b.satuan}</Td>
              </tr>
            ),
          )}
        </tbody>
      </table>

      {/* Sewa alat (D-209): bagi tim, yang perlu disiapkan — tanpa harga, tanpa milik/vendor. */}
      {isi.baris.some((b) => b.jenis === "alat") ? (
        <div className="mt-4 break-inside-avoid">
          <div className="mb-1 text-[14px] font-bold">Alat yang perlu disiapkan</div>
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#eee]">
                <Th lebar="6%">No</Th>
                <Th>Alat</Th>
                <Th lebar="8%" tengah>
                  Day
                </Th>
                <Th lebar="9%" tengah>
                  Qty
                </Th>
                <Th lebar="13%" tengah>
                  Vol.
                </Th>
              </tr>
            </thead>
            <tbody>
              {barisTabelDokumen(isi.baris.filter((b) => b.jenis === "alat"))
                .flatMap((b) => (b.jenis === "item" ? [b] : []))
                .map((b, i) => (
                  <tr key={b.kunci} className="break-inside-avoid">
                    <Td tengah>{i + 1}</Td>
                    <Td>
                      <span className="font-bold">{b.nama}</span>
                      {b.catatan ? <div className="text-[12px] whitespace-pre-line italic">{b.catatan}</div> : null}
                    </Td>
                    <Td tengah>{b.hari}</Td>
                    <Td tengah tebal>
                      {b.qty}
                    </Td>
                    <Td tengah>{b.satuan}</Td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {isi.catatan ? (
        <div className="mt-3 border border-black p-2">
          <div className="font-bold">Catatan:</div>
          <div className="whitespace-pre-line">{isi.catatan}</div>
        </div>
      ) : null}

      <table className="mt-10 w-full break-inside-avoid border-collapse">
        <tbody>
          <tr>
            <td className="w-1/3 px-2 align-top text-center">
              Dibuat,
              <div className="h-[55px]" />
              <div className="mx-auto w-[150px] border-t border-black" />
            </td>
            <td className="w-1/3 px-2 align-top text-center">
              Dapur,
              <div className="h-[55px]" />
              <div className="mx-auto w-[150px] border-t border-black" />
            </td>
            <td className="w-1/3 px-2 align-top text-center">
              Diterima,
              <div className="h-[55px]" />
              <div className="mx-auto w-[150px] border-t border-black" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Baris({
  label,
  nilai,
  tebal,
  sampingLabel,
  samping,
}: {
  label: string;
  nilai: string;
  tebal?: boolean;
  sampingLabel?: string;
  samping?: string;
}) {
  return (
    <tr>
      <td className="w-[22%] border border-[#999] px-2 py-1 align-top text-[#555]">{label}</td>
      <td
        className={`border border-[#999] px-2 py-1 align-top ${tebal ? "font-bold" : ""}`}
        colSpan={sampingLabel ? 1 : 3}
      >
        {nilai}
      </td>
      {sampingLabel ? (
        <>
          <td className="w-[16%] border border-[#999] px-2 py-1 align-top text-[#555]">
            {sampingLabel}
          </td>
          <td className="w-[18%] border border-[#999] px-2 py-1 align-top font-bold">
            {samping}
          </td>
        </>
      ) : null}
    </tr>
  );
}

function Th({
  children,
  lebar,
  tengah,
}: {
  children: React.ReactNode;
  lebar?: string;
  tengah?: boolean;
}) {
  return (
    <th
      className={`border border-[#999] px-2 py-1 font-bold ${tengah ? "text-center" : "text-left"}`}
      style={lebar ? { width: lebar } : undefined}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  tengah,
  tebal,
}: {
  children: React.ReactNode;
  tengah?: boolean;
  tebal?: boolean;
}) {
  return (
    <td
      className={`border border-[#999] px-2 py-1 align-top ${tengah ? "text-center" : ""} ${
        tebal ? "font-bold" : ""
      }`}
    >
      {children}
    </td>
  );
}
