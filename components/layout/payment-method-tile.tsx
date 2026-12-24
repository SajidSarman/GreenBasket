"use client"

import { useState } from "react"
import Image from "next/image"

type PaymentMethodTileProps = {
  name: string
  src: string
}

export function PaymentMethodTile({ name, src }: PaymentMethodTileProps) {
  const [imageUnavailable, setImageUnavailable] = useState(false)

  return (
    <div className="flex h-16 w-28 items-center justify-center rounded-md border border-gray-200 bg-white p-2 text-center text-gray-900 dark:border-gray-300 dark:bg-white dark:text-gray-900">
      {imageUnavailable ? (
        <span className="text-xs font-semibold">{name}</span>
      ) : (
        <Image
          src={src}
          alt={`${name} payment method logo`}
          width={96}
          height={40}
          unoptimized
          className={
            name === "Visa"
              ? "max-h-10 max-w-full rounded-sm bg-[#1a1f71] object-contain p-2"
              : "max-h-10 max-w-full object-contain"
          }
          onError={() => setImageUnavailable(true)}
        />
      )}
    </div>
  )
}
