import { apiGet, apiGetWithMeta, apiPatch, apiPost } from "@/lib/api/client"

export const DELIVERY_FEE_MINOR_UNITS = 6000

export type PaymentMethod = "stripe" | "cash_on_delivery"
export type PaymentStatus = "unpaid" | "paid"
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "ready_for_delivery"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"

export type DeliveryDetails = {
  recipientName: string
  phone: string
  address: string
  city: string
  area: string
  notes?: string
}

export type OrderItem = {
  productId: string
  productName: string
  unit: string
  quantity: number
  unitPrice: number
  discount: number
  lineTotal: number
}

export type OrderTotals = {
  subtotal: number
  discount: number
  deliveryFee: number
  total: number
  currency: string
}

export type Order = {
  id: string
  orderNumber: string
  customerId: string
  storeId: string
  items: OrderItem[]
  deliveryDetails: DeliveryDetails
  totals: OrderTotals
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  status: OrderStatus
  createdAt: string
  updatedAt: string
}

export type CreateOrderInput = {
  deliveryDetails: DeliveryDetails
  paymentMethod: PaymentMethod
}

export type OrderListQuery = {
  page: number
  limit: number
}

export type OrderListPage = {
  orders: Order[]
  page: number
  limit: number
  total: number
  totalPages: number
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

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1
}

function isDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value))
}

function parseDeliveryDetails(value: unknown): DeliveryDetails {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.recipientName) ||
    !isNonEmptyString(value.phone) ||
    !isNonEmptyString(value.address) ||
    !isNonEmptyString(value.city) ||
    !isNonEmptyString(value.area)
  ) {
    throw new Error("The order response contains invalid delivery details.")
  }

  let notes: string | undefined
  if (value.notes !== undefined && value.notes !== null) {
    if (typeof value.notes !== "string") {
      throw new Error("The order response contains invalid delivery notes.")
    }
    notes = value.notes
  }

  return {
    recipientName: value.recipientName,
    phone: value.phone,
    address: value.address,
    city: value.city,
    area: value.area,
    ...(notes === undefined ? {} : { notes }),
  }
}

function parseOrderItem(value: unknown): OrderItem {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.productId) ||
    !isNonEmptyString(value.productName) ||
    !isNonEmptyString(value.unit) ||
    !isPositiveSafeInteger(value.quantity) ||
    !isPositiveSafeInteger(value.unitPrice) ||
    !isNonNegativeSafeInteger(value.discount) ||
    !isNonNegativeSafeInteger(value.lineTotal)
  ) {
    throw new Error("The order response contains an invalid item.")
  }

  return {
    productId: value.productId,
    productName: value.productName,
    unit: value.unit,
    quantity: value.quantity,
    unitPrice: value.unitPrice,
    discount: value.discount,
    lineTotal: value.lineTotal,
  }
}

function parseOrderTotals(value: unknown): OrderTotals {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.subtotal) ||
    !isNonNegativeSafeInteger(value.discount) ||
    !isNonNegativeSafeInteger(value.deliveryFee) ||
    !isNonNegativeSafeInteger(value.total) ||
    !isNonEmptyString(value.currency)
  ) {
    throw new Error("The order response contains invalid totals.")
  }

  return {
    subtotal: value.subtotal,
    discount: value.discount,
    deliveryFee: value.deliveryFee,
    total: value.total,
    currency: value.currency,
  }
}

export function parseOrder(value: unknown): Order {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.orderNumber) ||
    !isNonEmptyString(value.customerId) ||
    !isNonEmptyString(value.storeId) ||
    !Array.isArray(value.items) ||
    (value.paymentMethod !== "stripe" &&
      value.paymentMethod !== "cash_on_delivery") ||
    (value.paymentStatus !== "unpaid" && value.paymentStatus !== "paid") ||
    !orderStatuses.includes(value.status as OrderStatus) ||
    !isDateString(value.createdAt) ||
    !isDateString(value.updatedAt)
  ) {
    throw new Error("The order response is invalid.")
  }

  return {
    id: value.id,
    orderNumber: value.orderNumber,
    customerId: value.customerId,
    storeId: value.storeId,
    items: value.items.map(parseOrderItem),
    deliveryDetails: parseDeliveryDetails(value.deliveryDetails),
    totals: parseOrderTotals(value.totals),
    paymentMethod: value.paymentMethod,
    paymentStatus: value.paymentStatus,
    status: value.status as OrderStatus,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function isSafeInteger(value: unknown, minimum: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= minimum
  )
}

function parseOrderListMeta(value: unknown) {
  if (
    !isRecord(value) ||
    !isSafeInteger(value.page, 1) ||
    !isSafeInteger(value.limit, 1) ||
    !isSafeInteger(value.total, 0) ||
    !isSafeInteger(value.totalPages, 0)
  ) {
    throw new Error("The order pagination response is invalid.")
  }

  return {
    page: value.page,
    limit: value.limit,
    total: value.total,
    totalPages: value.totalPages,
  }
}

function parseOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) {
    throw new Error("The order list response is invalid.")
  }

  return value.map(parseOrder)
}

export function createOrder(input: CreateOrderInput) {
  const { deliveryDetails, paymentMethod } = input
  const body: Record<string, unknown> = {
    deliveryDetails: {
      recipientName: deliveryDetails.recipientName,
      phone: deliveryDetails.phone,
      address: deliveryDetails.address,
      city: deliveryDetails.city,
      area: deliveryDetails.area,
      ...(deliveryDetails.notes === undefined
        ? {}
        : { notes: deliveryDetails.notes }),
    },
    paymentMethod,
  }

  return apiPost("/orders", body, parseOrder)
}

export function getOrderById(orderId: string) {
  return apiGet(`/orders/${encodeURIComponent(orderId)}`, parseOrder)
}

export function getCustomerOrders(query: OrderListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })

  return apiGetWithMeta(`/orders?${params.toString()}`, parseOrders).then(
    ({ data, meta }) => ({
      orders: data,
      ...parseOrderListMeta(meta),
    })
  )
}

export function cancelOrder(orderId: string) {
  return apiPatch(
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    undefined,
    parseOrder
  )
}

export function canCustomerCancelOrder(order: Order) {
  return order.status === "pending" && order.paymentStatus === "unpaid"
}
