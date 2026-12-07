import { NextResponse } from "next/server";

import { ORANG_ASLI, penyetujuCuti, saldoPeserta } from "@/lib/cuti";
import { pesanCutiMenunggu, pesanSisaCuti } from "@/lib/hitung/cuti";
import { labelPeriode } from "@/lib/hitung/opname";
import { pesanHutangJatuhTempo, pesanJadwalBesok, pesanKwitansiMeterai, pesanPengingatOpname, pesanUlangTahun } from "@/lib/hitung/notifikasi";
import { pesanPengingatBayar, sisaHari } from "@/lib/hitung/pengingat-bayar";
import { mendatang } from "@/lib/hitung/ulang-tahun";
import { kwitansiBelumBermeterai } from "@/lib/kwitansi";
import { prisma } from "@/lib/prisma";
import { akunBerperan, kirimPush } from "@/lib/push";
import { pengingatOpname } from "@/lib/stok";
import { invoiceTanpaTanggal, kelengkapanTanggal } from "@/lib/jadwal-masak";
import { pesanKelengkapan } from "@/lib/kelengkapan";

/* ==========================================================================
   PENGINGAT TERJADWAL (D-096) — dipanggil Cron Vercel (web/vercel.json),
   dijaga CRON_SECRET (Vercel mengirim "Authorization: Bearer <CRON_SECRET>").
     sore (17.00 WIB): jadwal besok ke tiap anggota kloter yang punya akun;
                       kelengkapan pesanan besok (jam/tempat/jadwal masak/driver,
                       invoice tanpa tanggal) → owner, admin, kepala dapur (docs/25 #5)
     pagi (06.00 WIB): opname bulan ini belum dimulai/final (tgl 1–3) → gudang;
                       hutang supplier jatuh tempo hari ini / lewat → Finance;
                       ulang tahun hari ini & besok → owner & admin (D-109),
                       kecuali yang berulang tahun (tetap kejutan);
                       tagihan kantor masuk masa pengingat / lewat (D-128) →
                       Finance (+ notif_finance) & PIC tagihan masing-masing;
                       kwitansi wajib meterai yang belum diberi meterai (D-130) → Finance;
                       cuti menunggu persetujuan → penyetuju (D-259); sisa cuti tahun lalu
                       14 hari sebelum hangus & sisa tahun ini tiap 1 Desember → orangnya
   ========================================================================== */

export const dynamic = "force-dynamic";

const hariIniWib = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const tgl = (s: string) => new Date(`${s}T00:00:00Z`);

export async function GET(request: Request, { params }: { params: Promise<{ jenis: string }> }) {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia || request.headers.get("authorization") !== `Bearer ${rahasia}`) return new NextResponse("Tidak ada akses.", { status: 401 });
  const { jenis } = await params;
  const hariIni = hariIniWib();

  if (jenis === "sore") {
    const besok = new Date(Date.parse(`${hariIni}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    const tugas = await prisma.event_assignments.findMany({
      where: { user_id: { not: null }, event_kloters: { date: tgl(besok), events: { status: { not: "batal" } } } },
      select: { user_id: true, role: true, confirmed_at: true, event_kloters: { select: { no: true, depart_time: true, program_id: true, events: { select: { name: true } } } } },
    });
    const perOrang = new Map<bigint, typeof tugas>();
    for (const t of tugas) perOrang.set(t.user_id!, [...(perOrang.get(t.user_id!) ?? []), t]);
    let terkirim = 0;
    for (const [orang, daftar] of perOrang) {
      const pesan = pesanJadwalBesok(
        besok,
        daftar.map((t) => ({ jam: t.event_kloters.depart_time, event: t.event_kloters.program_id ? "Antar Ikut Menu Pesta" : t.event_kloters.events.name, kloter: t.event_kloters.no, captain: t.role === "captain", sudahSiap: Boolean(t.confirmed_at) })),
      );
      if (pesan) terkirim += (await kirimPush([orang], pesan)).terkirim;
    }
    // Kelengkapan pesanan besok (docs/25 #5): owner, admin, kepala dapur — selalu, juga saat kosong.
    const kelengkapan = await kelengkapanTanggal(besok);
    const tanpaTanggal = (await invoiceTanpaTanggal(hariIni)).length;
    const pengurus = await akunBerperan(["owner", "admin", "kepala_dapur"]);
    const cek = (await kirimPush(pengurus, pesanKelengkapan(besok, kelengkapan, tanpaTanggal))).terkirim;
    return NextResponse.json({ jenis, besok, orang: perOrang.size, terkirim, kelengkapan: { pesanan: kelengkapan.length, terkirim: cek } });
  }

  if (jenis === "pagi") {
    const hasil: Record<string, number> = {};
    const opname = await pengingatOpname();
    if (opname && Number(hariIni.slice(8, 10)) <= 3 && opname.status !== "diajukan") {
      hasil.opname = (await kirimPush(await akunBerperan(["gudang"]), pesanPengingatOpname(labelPeriode(opname.periode)))).terkirim;
    }
    const hutang = await prisma.supplier_payables.count({ where: { status: "belum", due_date: { lte: tgl(hariIni) } } });
    const pesanHutang = pesanHutangJatuhTempo(hutang);
    if (pesanHutang) hasil.hutang = (await kirimPush(await akunBerperan(["finance"]), pesanHutang)).terkirim;
    const ultah = mendatang(
      (await prisma.employee_birthdays.findMany({ select: { name: true, birth_day: true, birth_month: true, user_id: true } })).map((u) => ({ ...u, hari: u.birth_day, bulan: u.birth_month })),
      hariIni,
      1,
    );
    const pesanUltah = pesanUlangTahun(ultah.filter((u) => u.lagi === 0).map((u) => u.name), ultah.filter((u) => u.lagi === 1).map((u) => u.name));
    if (pesanUltah) {
      const yangUltah = new Set(ultah.flatMap((u) => (u.user_id ? [u.user_id] : [])));
      hasil.ulangTahun = (await kirimPush((await akunBerperan(["owner", "admin"])).filter((id) => !yangUltah.has(id)), pesanUltah)).terkirim;
    }
    // Pengingat Bayar (D-128): tiap pagi sampai dicatat dibayar. Finance menerima semua; PIC hanya tagihannya.
    const tagihan = (
      await prisma.bills.findMany({ where: { status: "aktif" }, select: { name: true, amount: true, next_due: true, remind_days: true, pic_user_id: true } })
    )
      .map((t) => ({ nama: t.name, nominal: t.amount === null ? null : Number(t.amount), sisa: sisaHari(t.next_due.toISOString().slice(0, 10), hariIni), ingatkan: t.remind_days, pic: t.pic_user_id }))
      .filter((t) => t.sisa <= t.ingatkan);
    if (tagihan.length) {
      const finance = await akunBerperan(["finance"]);
      const pesan = pesanPengingatBayar(tagihan)!;
      hasil.tagihan = (await kirimPush(finance, pesan)).terkirim;
      const perPic = new Map<bigint, typeof tagihan>();
      for (const t of tagihan) if (t.pic && !finance.includes(t.pic)) perPic.set(t.pic, [...(perPic.get(t.pic) ?? []), t]);
      for (const [pic, daftar] of perPic) hasil.tagihan += (await kirimPush([pic], pesanPengingatBayar(daftar)!)).terkirim;
    }
    // Meterai kwitansi (D-130): tiap pagi sampai e-meterai diunggah / meterai tempel ditandai / ditandai tidak perlu.
    const pesanMeterai = pesanKwitansiMeterai((await kwitansiBelumBermeterai()).map((k) => k.nomor));
    if (pesanMeterai) hasil.meterai = (await kirimPush(await akunBerperan(["finance"]), pesanMeterai)).terkirim;
    // Cuti (D-259): yang menunggu → penyetuju, tiap pagi sampai diputuskan (pemohon tidak ikut dikirimi soal cutinya sendiri).
    const cutiMenunggu = await prisma.leave_requests.findMany({ where: { status: "menunggu", users: ORANG_ASLI }, select: { user_id: true } });
    if (cutiMenunggu.length) {
      hasil.cutiMenunggu = 0;
      for (const id of await penyetujuCuti()) {
        const pesan = pesanCutiMenunggu(cutiMenunggu.filter((c) => c.user_id !== id).length);
        if (pesan) hasil.cutiMenunggu += (await kirimPush([id], pesan)).terkirim;
      }
    }
    const { daftar: saldoCuti, aturan: aturanCuti } = await saldoPeserta(Number(hariIni.slice(0, 4)), hariIni);
    const batasBawaan = new Date(tgl(saldoCuti[0]?.saldo.bawaSampai ?? hariIni).getTime() - 14 * 86_400_000).toISOString().slice(0, 10);
    for (const { profil, saldo } of saldoCuti) {
      const pesan =
        hariIni === batasBawaan && saldo.bawaanTersisa > 0
          ? pesanSisaCuti(saldo.bawaanTersisa, saldo.bawaSampai, aturanCuti.bawaMaks)
          : hariIni.slice(5) === "12-01"
            ? pesanSisaCuti(saldo.sisa, null, aturanCuti.bawaMaks)
            : null;
      if (pesan) hasil.sisaCuti = (hasil.sisaCuti ?? 0) + (await kirimPush([profil.user_id], pesan)).terkirim;
    }
    return NextResponse.json({ jenis, hariIni, ...hasil });
  }

  return new NextResponse("Jenis tidak dikenal.", { status: 404 });
}
