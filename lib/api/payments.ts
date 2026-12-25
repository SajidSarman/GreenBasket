import { apiPost } from "@/lib/api/client"

export type StripeCheckoutSession = {
  orderId: string
  orderNumber: string
  paymentId: string
  providerReference: string
  checkoutUrl: string
  amount: number
  currency: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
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

function parseStripeCheckoutSession(value: unknown): StripeCheckoutSession {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.orderId) ||
    !isNonEmptyString(value.orderNumber) ||
    !isNonEmptyString(value.paymentId) ||
    !isNonEmptyString(value.providerReference) ||
    !isValidHttpUrl(value.checkoutUrl) ||
    !isNonNegativeSafeInteger(value.amount) ||
    !isNonEmptyString(value.currency)
  ) {
    throw new Error("The Stripe checkout response is invalid.")
  }

  return {
    orderId: value.orderId,
    orderNumber: value.orderNumber,
    paymentId: value.paymentId,
    providerReference: value.providerReference,
    checkoutUrl: value.checkoutUrl,
    amount: value.amount,
    currency: value.currency,
  }
}

export function createStripeCheckoutSession(orderId: string) {
  return apiPost(
    "/payments/stripe/checkout",
    { orderId },
    parseStripeCheckoutSession
  )
}
