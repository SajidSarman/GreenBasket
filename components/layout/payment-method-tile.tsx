"use client"

import { Banknote } from "lucide-react"
import Image from "next/image"

type PaymentMethodTileProps = {
  name: string
  src?: string
  icon?: "banknote"
}

export function PaymentMethodTile({ name, src, icon }: PaymentMethodTileProps) {
  return (
    <div
      title={icon === "banknote" ? "Cash on Delivery" : undefined}
      aria-label={icon === "banknote" ? "Cash on Delivery" : `${name} payment method logo`}
      className="flex h-8 w-12 shrink-0 items-center justify-center rounded border border-border bg-white p-1 dark:border-border dark:bg-white"
    >
      {src ? (
        <Image
          src={src}
          alt={`${name} payment method logo`}
          width={48}
          height={32}
          unoptimized
          loading="eager"
          className="h-full w-auto max-w-full object-contain"
        />
      ) : icon === "banknote" ? (
        <Banknote aria-hidden="true" className="size-4 text-gray-900" />
      ) : (
        <span className="text-[10px] font-semibold leading-none text-gray-900">
          {name}
        </span>
      )}
    </div>
  )
}
