import { apiGet } from "@/lib/api/client"
import type { OrderStatus, PaymentStatus } from "@/lib/api/orders"

export type CustomerOverviewSummary = {
  totalOrders: number
  pendingOrders: number
  deliveredOrders: number
  cancelledOrders: number
  totalSpent: number
  currency: string
}

export type CustomerSpendingPoint = {
  date: string
  amount: number
}

export type CustomerRecentOrder = {
  id: string
  orderNumber: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  total: number
  currency: string
  createdAt: string
}

export type CustomerOverview = {
  summary: CustomerOverviewSummary
  spendingChart: CustomerSpendingPoint[]
  recentOrders: CustomerRecentOrder[]
}

const orderStatuses: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "ready_for_delivery",
  "out_for_delivery",
  "delivered",
  "cancelled",
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function isDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value))
}

function parseSummary(value: unknown): CustomerOverviewSummary {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.totalOrders) ||
    !isNonNegativeSafeInteger(value.pendingOrders) ||
    !isNonNegativeSafeInteger(value.deliveredOrders) ||
    !isNonNegativeSafeInteger(value.cancelledOrders) ||
    !isNonNegativeSafeInteger(value.totalSpent) ||
    !isNonEmptyString(value.currency)
  ) {
    throw new Error("The customer overview summary is invalid.")
  }

  return {
    totalOrders: value.totalOrders,
    pendingOrders: value.pendingOrders,
    deliveredOrders: value.deliveredOrders,
    cancelledOrders: value.cancelledOrders,
    totalSpent: value.totalSpent,
    currency: value.currency,
  }
}

function parseSpendingChart(value: unknown): CustomerSpendingPoint[] {
  if (!Array.isArray(value)) {
    throw new Error("The customer spending chart response is invalid.")
  }

  return value.map((point) => {
    if (
      !isRecord(point) ||
      !isIsoDate(point.date) ||
      !isNonNegativeSafeInteger(point.amount)
    ) {
      throw new Error("The customer spending chart contains invalid data.")
    }

    return { date: point.date, amount: point.amount }
  })
}

function parseRecentOrder(value: unknown): CustomerRecentOrder {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.orderNumber) ||
    !orderStatuses.includes(value.status as OrderStatus) ||
    (value.paymentStatus !== "unpaid" && value.paymentStatus !== "paid") ||
    !isNonNegativeSafeInteger(value.total) ||
    !isNonEmptyString(value.currency) ||
    !isDateString(value.createdAt)
  ) {
    throw new Error("The customer overview contains an invalid recent order.")
  }

  return {
    id: value.id,
    orderNumber: value.orderNumber,
    status: value.status as OrderStatus,
    paymentStatus: value.paymentStatus,
    total: value.total,
    currency: value.currency,
    createdAt: value.createdAt,
  }
}

function parseCustomerOverview(value: unknown): CustomerOverview {
  if (
    !isRecord(value) ||
    !Array.isArray(value.recentOrders) ||
    !Array.isArray(value.spendingChart)
  ) {
    throw new Error("The customer overview response is invalid.")
  }

  return {
    summary: parseSummary(value.summary),
    spendingChart: parseSpendingChart(value.spendingChart),
    recentOrders: value.recentOrders.map(parseRecentOrder),
  }
}

export function getCustomerOverview() {
  return apiGet("/customer/overview", parseCustomerOverview)
}
