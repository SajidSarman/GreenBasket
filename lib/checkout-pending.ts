const PENDING_STRIPE_ORDER_KEY = "greenbasket:pending-stripe-order"

export type PendingStripeOrder = {
  orderId: string
  checkoutSessionId?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function getPendingStripeOrder(): PendingStripeOrder | null {
  if (typeof window === "undefined") return null

  try {
    const raw = window.sessionStorage.getItem(PENDING_STRIPE_ORDER_KEY)
    if (!raw) return null

    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !isNonEmptyString(parsed.orderId)) {
      return null
    }

    const checkoutSessionId = isNonEmptyString(parsed.checkoutSessionId)
      ? parsed.checkoutSessionId
      : undefined

    return {
      orderId: parsed.orderId,
      ...(checkoutSessionId === undefined ? {} : { checkoutSessionId }),
    }
  } catch {
    return null
  }
}

export function savePendingStripeOrder(pending: PendingStripeOrder) {
  if (typeof window === "undefined") return

  try {
    window.sessionStorage.setItem(
      PENDING_STRIPE_ORDER_KEY,
      JSON.stringify(pending)
    )
  } catch {
    // Session storage can be unavailable in private or restricted browser modes.
  }
}

export function clearPendingStripeOrder() {
  if (typeof window === "undefined") return

  try {
    window.sessionStorage.removeItem(PENDING_STRIPE_ORDER_KEY)
  } catch {
    // Session storage can be unavailable in private or restricted browser modes.
  }
}
