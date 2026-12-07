"use client";

import { CopyPlus, Ban, FileText, MoreHorizontal, PencilLine, Trash2, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { DialogHapus } from "@/components/dialog-hapus";
import { DialogPembatalan } from "@/components/dialog-pembatalan";

import { batalkanTagihan, hapusTagihan } from "./actions";

export function AksiBaris({
  id,
  nomor,
  status,
  sudahDibayar,
  bolehKelolaUang,
}: {
  id: string;
  nomor: string;
  status: string;
  sudahDibayar: boolean;
  bolehKelolaUang: boolean;
}) {
  const router = useRouter();
  const [bukaBatal, setBukaBatal] = useState(false);
  const [bukaHapus, setBukaHapus] = useState(false);

  // Invoice yang sudah menerima payment TETAP boleh diubah: tambahan menu
  // saat acara berlangsung adalah kejadian biasa. Yang menjaga adalah aturan
  // di simpan.ts — nilainya tidak boleh jatuh di bawah uang yang sudah
  // masuk. Lihat catatan di sana.
  const bolehUbah = status !== "cancelled";
  const belumLunas = ["unpaid", "partial", "overdue"].includes(status);

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-8 pointer-coarse:size-11"
            aria-label={`Tindakan untuk ${nomor}`}
          />
        }
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={() => router.push(`/tagihan/${id}`)}>
          <FileText className="size-4" />
          Lihat detail
        </DropdownMenuItem>
        {/* Pesanan berulang mulai dari dokumen lama (D-202); dulu hanya di header detail (audit Q11). */}
        <DropdownMenuItem onClick={() => router.push(`/tagihan/baru?salin=${id}`)}>
          <CopyPlus className="size-4" />
          Pakai lagi
        </DropdownMenuItem>

        {bolehUbah ? (
          <DropdownMenuItem onClick={() => router.push(`/tagihan/${id}/ubah`)}>
            <PencilLine className="size-4" />
            Ubah
          </DropdownMenuItem>
        ) : null}

        {bolehKelolaUang && belumLunas ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => router.push(`/pembayaran/baru?tagihan=${id}`)}
            >
              <Wallet className="size-4" />
              Catat pembayaran
            </DropdownMenuItem>
          </>
        ) : null}

        {bolehKelolaUang && status !== "cancelled" && !sudahDibayar ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setBukaBatal(true)}>
              <Ban className="size-4" />
              Batalkan invoice
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setBukaHapus(true)}
            >
              <Trash2 className="size-4" />
              Hapus
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>

    <DialogHapus
      terbuka={bukaHapus}
      onTerbukaChange={setBukaHapus}
      judul={`Hapus ${nomor}?`}
      labelTombol="Hapus invoice"
      onHapus={async () => {
        await hapusTagihan(id);
        toast.success(`${nomor} dihapus.`);
      }}
    >
      Semua baris menu, biaya, dan perkiraan untungnya ikut terhapus. Kalau ordernya batal tapi jejaknya perlu
      disimpan, pilih <strong className="text-foreground">Batalkan invoice</strong>.
    </DialogHapus>

    <DialogPembatalan
      terbuka={bukaBatal}
      onTerbukaChange={setBukaBatal}
      judul={`Batalkan ${nomor}?`}
      keterangan="Invoice tetap tersimpan dan terlihat di daftar, tetapi ditandai dibatalkan dan tidak lagi dihitung sebagai piutang."
      labelTombol="Batalkan invoice"
      onBatalkan={async (alasan) => {
        await batalkanTagihan(id, alasan);
        toast.success(`${nomor} dibatalkan.`);
        router.refresh();
      }}
    />
    </>
  );
}
