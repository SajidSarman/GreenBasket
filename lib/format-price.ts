const wholeTakaFormatter = new Intl.NumberFormat("en-BD", {
  maximumFractionDigits: 0,
})

export function formatPrice(poisha: number) {
  if (!Number.isSafeInteger(poisha) || poisha < 0) {
    throw new RangeError(
      "Price must be a non-negative integer number of poisha."
    )
  }

  const taka = Math.floor(poisha / 100)
  const remainder = String(poisha % 100).padStart(2, "0")

  return `BDT ${wholeTakaFormatter.format(taka)}.${remainder}`
}
