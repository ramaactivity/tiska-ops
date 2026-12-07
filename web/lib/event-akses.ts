import "server-only";

import type { Prisma } from "@prisma/client";

import type { Sesi } from "./auth";

/**
 * Sales melihat event dari quotation miliknya, atau — untuk event yang lahir dari
 * invoice tanpa quotation (D-257) — dari invoice miliknya; peran lain semua (D-049).
 * Dibungkus AND supaya tidak bertabrakan dengan `OR` milik pemanggil (mis. saringan tanggal).
 */
export function eventMiliknya(sesi: Sesi): Prisma.eventsWhereInput {
  if (sesi.peran !== "sales") return {};
  const saya = BigInt(sesi.id);
  return { AND: [{ OR: [{ quotations: { created_by: saya } }, { quotation_id: null, invoices: { created_by: saya } }] }] };
}
