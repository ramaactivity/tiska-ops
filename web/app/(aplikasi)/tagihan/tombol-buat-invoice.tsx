"use client";

import { ChevronDown, FilePlus2, FileText, Plus } from "lucide-react";
import Link from "@/components/ui/intent-link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type QuotationSiapInvoice = { id: string; nomor: string; pelanggan: string; acara: string };

/**
 * "Buat invoice" dimulai dari memilih sumbernya (pola Tetra Ops; audit K2):
 * quotation yang sudah disetujui tapi belum di-invoice ditawarkan lebih dulu,
 * supaya isinya tidak diketik ulang dari nol. Tanpa quotation tetap satu ketukan.
 */
export function TombolBuatInvoice({ siap, ukuran }: { siap: QuotationSiapInvoice[]; ukuran?: "sm" }) {
  const router = useRouter();
  if (!siap.length) {
    return (
      <Button size={ukuran} render={<Link href="/tagihan/baru" />}>
        <Plus className="size-4" />
        Buat invoice
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size={ukuran} />}>
        <Plus className="size-4" />
        Buat invoice
        <ChevronDown className="size-4 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Dari quotation disetujui ({siap.length})</DropdownMenuLabel>
        {siap.slice(0, 8).map((q) => (
          <DropdownMenuItem key={q.id} onClick={() => router.push(`/tagihan/baru?dari=${q.id}`)} className="items-start">
            <FileText className="mt-0.5 size-4" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{q.pelanggan}</span>
              <span className="nomor-dokumen truncate text-xs text-muted-foreground">
                {q.nomor} · {q.acara}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
        {siap.length > 8 ? (
          <DropdownMenuItem onClick={() => router.push("/penawaran?status=belum-invoice")}>
            Lihat semua {siap.length} quotation…
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/tagihan/baru")}>
          <FilePlus2 className="size-4" />
          Tanpa quotation (order langsung)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
