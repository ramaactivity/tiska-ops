"use client";

import { Banknote, ChevronDown, FilePlus2, FileText, MessageCircle, PencilLine, Printer } from "lucide-react";
import Link from "@/components/ui/intent-link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { OpsiCari } from "@/components/pilih-cari";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

import { DialogPelanggan, type Pelanggan } from "../dialog-pelanggan";

/**
 * Kepala halaman customer (audit 28, Hick): satu tombol utama — "Catat payment" kalau masih ada piutang,
 * selain itu "Buat quotation" — sisanya di menu "Lainnya".
 */
export function AksiKepala({
  pelanggan,
  opsiRekanan,
  wa,
  boleh,
  adaSisa,
}: {
  pelanggan: Pelanggan;
  opsiRekanan: OpsiCari[];
  wa: string | null;
  boleh: { penawaran: boolean; tagihan: boolean; pembayaran: boolean };
  adaSisa: boolean;
}) {
  const router = useRouter();
  const [bukaUbah, setBukaUbah] = useState(false);
  const q = `?pelanggan=${pelanggan.id}`;
  const utamaBayar = adaSisa && boleh.pembayaran;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
          Lainnya
          <ChevronDown className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {boleh.penawaran && utamaBayar ? (
            <DropdownMenuItem onClick={() => router.push(`/penawaran/baru${q}`)}>
              <FilePlus2 className="size-4" />
              Buat quotation
            </DropdownMenuItem>
          ) : null}
          {boleh.tagihan ? (
            <DropdownMenuItem onClick={() => router.push(`/tagihan/baru${q}`)}>
              <FileText className="size-4" />
              Buat invoice tanpa quotation
            </DropdownMenuItem>
          ) : null}
          {boleh.pembayaran && !utamaBayar ? (
            <DropdownMenuItem onClick={() => router.push(`/pembayaran/baru${q}`)}>
              <Banknote className="size-4" />
              Catat payment
            </DropdownMenuItem>
          ) : null}
          {wa ? (
            <DropdownMenuItem onClick={() => window.open(`https://wa.me/${wa}`, "_blank", "noopener")}>
              <MessageCircle className="size-4" />
              Chat WhatsApp
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={() => setBukaUbah(true)}>
            <PencilLine className="size-4" />
            Ubah data customer
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => window.open(`/pelanggan/${pelanggan.id}/cetak`, "_blank", "noopener")}>
            <Printer className="size-4" />
            Cetak kartu piutang
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {utamaBayar ? (
        <Button size="sm" render={<Link href={`/pembayaran/baru${q}`} />}>
          <Banknote className="size-4" />
          Catat payment
        </Button>
      ) : boleh.penawaran ? (
        <Button size="sm" render={<Link href={`/penawaran/baru${q}`} />}>
          <FilePlus2 className="size-4" />
          Buat quotation
        </Button>
      ) : null}

      <DialogPelanggan opsiRekanan={opsiRekanan} pelanggan={pelanggan} terbuka={bukaUbah} onTerbukaChange={setBukaUbah} />
    </div>
  );
}
