import { apiGet, apiPut } from "@/lib/api/client"

export type CartSummary = {
  items: Array<{ productId: string; quantity: number }>
  totalQuantity: number
}

export const CART_UPDATED_EVENT = "greenbasket:cart-updated"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

function parseCartSummary(value: unknown): CartSummary {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !isNonNegativeSafeInteger(value.totalQuantity)
  ) {
    throw new Error("The cart response is invalid.")
  }

  const items = value.items.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.productId !== "string" ||
      item.productId.length === 0 ||
      !Number.isSafeInteger(item.quantity) ||
      typeof item.quantity !== "number" ||
      item.quantity < 1
    ) {
      throw new Error("The cart response contains an invalid item.")
    }

    return { productId: item.productId, quantity: item.quantity }
  })

  return { items, totalQuantity: value.totalQuantity }
}

export function getCurrentCartSummary() {
  return apiGet("/cart", parseCartSummary)
}

export function setCartItemQuantity(productId: string, quantity: number) {
  return apiPut("/cart/items", { productId, quantity }, () => undefined)
}

export function publishCartQuantity(totalQuantity: number) {
  window.dispatchEvent(
    new CustomEvent(CART_UPDATED_EVENT, { detail: { totalQuantity } })
  )
}
