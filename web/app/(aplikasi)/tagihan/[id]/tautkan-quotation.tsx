"use client";

import { Link2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

import { tautkanQuotation } from "../actions";

/** Invoice tanpa quotation → tautkan ke quotation customer yang sama (audit K9). */
export function TautkanQuotation({ idTagihan, calon }: { idTagihan: string; calon: { id: string; nomor: string; acara: string }[] }) {
  const [menunggu, mulai] = useTransition();
  if (!calon.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="link" size="sm" className="h-auto p-0 text-[0.9375rem]" disabled={menunggu} />}>
        <Link2 className="size-4" />
        Tautkan quotation
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        <DropdownMenuLabel>Quotation customer ini yang belum jadi invoice</DropdownMenuLabel>
        {calon.map((q) => (
          <DropdownMenuItem
            key={q.id}
            onClick={() =>
              mulai(async () => {
                try {
                  await tautkanQuotation(idTagihan, q.id);
                  toast.success(`Tertaut ke ${q.nomor}.`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Gagal menautkan.");
                }
              })
            }
            className="flex-col items-start gap-0"
          >
            <span className="nomor-dokumen">{q.nomor}</span>
            <span className="text-xs text-muted-foreground">{q.acara}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
