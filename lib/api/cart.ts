import { apiDelete, apiGet, apiPut } from "@/lib/api/client"

export type CartItem = {
  productId: string
  name: string
  imageUrl: string
  unit: string
  quantity: number
  unitPrice: number
  discount: number
  lineTotal: number
  storeName?: string
}

export type CartTotals = {
  subtotal: number
  discount: number
  total: number
  currency: string
}

export type CartSummary = {
  items: CartItem[]
  totalQuantity: number
  totals: CartTotals
}

export const CART_UPDATED_EVENT = "greenbasket:cart-updated"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1
}

function isValidHttpUrl(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false

  try {
    const url = new URL(value)
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.username.length === 0 &&
      url.password.length === 0
    )
  } catch {
    return false
  }
}

function parseCartItem(value: unknown): CartItem {
  if (!isRecord(value)) {
    throw new Error("The cart response contains an invalid item.")
  }
  if (!isNonEmptyString(value.productId)) {
    throw new Error("The cart response contains an invalid product id.")
  }
  if (!isNonEmptyString(value.name)) {
    throw new Error("The cart response contains an invalid item name.")
  }
  if (!isValidHttpUrl(value.imageUrl)) {
    throw new Error("The cart response contains an invalid item image URL.")
  }
  if (!isNonEmptyString(value.unit)) {
    throw new Error("The cart response contains an invalid item unit.")
  }
  if (!isPositiveSafeInteger(value.quantity)) {
    throw new Error("The cart response contains an invalid item quantity.")
  }
  if (!isPositiveSafeInteger(value.unitPrice)) {
    throw new Error("The cart response contains an invalid unit price.")
  }
  if (!isNonNegativeSafeInteger(value.discount)) {
    throw new Error("The cart response contains an invalid discount.")
  }
  if (!isNonNegativeSafeInteger(value.lineTotal)) {
    throw new Error("The cart response contains an invalid line total.")
  }

  let storeName: string | undefined
  if (value.storeName !== undefined && value.storeName !== null) {
    if (!isNonEmptyString(value.storeName)) {
      throw new Error("The cart response contains an invalid store name.")
    }
    storeName = value.storeName
  }

  return {
    productId: value.productId,
    name: value.name,
    imageUrl: value.imageUrl,
    unit: value.unit,
    quantity: value.quantity,
    unitPrice: value.unitPrice,
    discount: value.discount,
    lineTotal: value.lineTotal,
    ...(storeName === undefined ? {} : { storeName }),
  }
}

function parseCartTotals(value: unknown): CartTotals {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.subtotal) ||
    !isNonNegativeSafeInteger(value.discount) ||
    !isNonNegativeSafeInteger(value.total) ||
    !isNonEmptyString(value.currency)
  ) {
    throw new Error("The cart totals response is invalid.")
  }

  return {
    subtotal: value.subtotal,
    discount: value.discount,
    total: value.total,
    currency: value.currency,
  }
}

function parseCartSummary(value: unknown): CartSummary {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !isNonNegativeSafeInteger(value.totalQuantity)
  ) {
    throw new Error("The cart response is invalid.")
  }

  return {
    items: value.items.map(parseCartItem),
    totalQuantity: value.totalQuantity,
    totals: parseCartTotals(value.totals),
  }
}

export function getCurrentCartSummary() {
  return apiGet("/cart", parseCartSummary)
}

export function setCartItemQuantity(productId: string, quantity: number) {
  return apiPut("/cart/items", { productId, quantity }, () => undefined)
}

export function removeCartItem(productId: string) {
  return apiDelete(`/cart/items/${encodeURIComponent(productId)}`, () => undefined)
}

export function publishCartQuantity(totalQuantity: number) {
  window.dispatchEvent(
    new CustomEvent(CART_UPDATED_EVENT, { detail: { totalQuantity } })
  )
}
