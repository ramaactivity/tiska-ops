"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type ButirLainnya = { label: string; href: string; ikon?: React.ReactNode; tabBaru?: boolean; unduh?: boolean };

/**
 * Tombol "Lainnya" di kepala halaman detail (audit I10, Hick): tindakan yang jarang dipakai (Excel, Dapur, Pakai
 * lagi, Biaya) dikumpulkan di sini supaya hanya satu tombol utama yang menonjol.
 */
export function MenuLainnya({ butir }: { butir: ButirLainnya[] }) {
  const router = useRouter();
  if (!butir.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
        Lainnya
        <ChevronDown className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {butir.map((b) => (
          <DropdownMenuItem
            key={b.href}
            onClick={() => (b.tabBaru ? window.open(b.href, "_blank", "noopener") : b.unduh ? (window.location.href = b.href) : router.push(b.href))}
          >
            {b.ikon}
            {b.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
