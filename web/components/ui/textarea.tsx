"use client"

import * as React from "react"
import { cn } from "cn"

import { useBawaanDraf } from "@/components/draf-form"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const draf = useBawaanDraf(props.value === undefined ? props.name : undefined, String(props.defaultValue ?? ""))
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 w-full rounded-[10px] border border-input bg-card px-3 py-2.5 text-[16px] transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-[0.9375rem] leading-relaxed dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
      {...(draf.bawaan === undefined ? {} : { defaultValue: draf.bawaan })}
      onInput={(e) => {
        draf.catat(e.currentTarget.value)
        props.onInput?.(e)
      }}
    />
  )
}

export { Textarea }
