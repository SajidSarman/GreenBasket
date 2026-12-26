import {
  apiDelete,
  apiGet,
  apiGetWithMeta,
  apiPatch,
  apiPost,
} from "@/lib/api/client"
import {
  parseOrder,
  type Order,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/api/orders"

export type ManagerOverviewSummary = {
  totalProducts: number
  lowStockProducts: number
  totalOrders: number
  pendingOrders: number
  paidRevenue: number
  currency: string
}

export type ManagerOrderStatusCount = {
  status: OrderStatus
  count: number
}

export type ManagerSalesPoint = {
  date: string
  orderCount: number
  revenue: number
}

export type ManagerRecentOrder = {
  id: string
  orderNumber: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  total: number
  currency: string
  createdAt: string
}

export type ManagerOverview = {
  summary: ManagerOverviewSummary
  ordersByStatus: ManagerOrderStatusCount[]
  salesChart: ManagerSalesPoint[]
  recentOrders: ManagerRecentOrder[]
}

export type ManagerProduct = {
  id: string
  storeId: string
  storeName: string
  categoryId: string
  categoryName: string
  name: string
  slug: string
  description: string
  imageUrl: string
  unit: string
  price: number
  discountPrice?: number
  stock: number
  isActive: boolean
}

export type ManagerProductListQuery = {
  page: number
  limit: number
}

export type ManagerProductPage = {
  products: ManagerProduct[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type CreateManagerProductInput = {
  categoryId: string
  name: string
  slug: string
  description: string
  imageUrl: string
  unit: string
  price: number
  discountPrice?: number
  stock: number
}

export type UpdateManagerProductInput = {
  categoryId?: string
  name?: string
  slug?: string
  description?: string
  imageUrl?: string
  unit?: string
  price?: number
  discountPrice?: number | null
  stock?: number
  isActive?: boolean
}

export type ManagerOrderListQuery = {
  page: number
  limit: number
}

export type ManagerOrderListPage = {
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

const forwardOrderStatuses: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "confirmed",
  confirmed: "processing",
  processing: "ready_for_delivery",
  ready_for_delivery: "out_for_delivery",
  out_for_delivery: "delivered",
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

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 1
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function isDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value))
}

function parseManagerSummary(value: unknown): ManagerOverviewSummary {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.totalProducts) ||
    !isNonNegativeSafeInteger(value.lowStockProducts) ||
    !isNonNegativeSafeInteger(value.totalOrders) ||
    !isNonNegativeSafeInteger(value.pendingOrders) ||
    !isNonNegativeSafeInteger(value.paidRevenue) ||
    !isNonEmptyString(value.currency)
  ) {
    throw new Error("The manager overview summary is invalid.")
  }

  return {
    totalProducts: value.totalProducts,
    lowStockProducts: value.lowStockProducts,
    totalOrders: value.totalOrders,
    pendingOrders: value.pendingOrders,
    paidRevenue: value.paidRevenue,
    currency: value.currency,
  }
}

function parseOrdersByStatus(value: unknown): ManagerOrderStatusCount[] {
  if (!Array.isArray(value)) {
    throw new Error("The manager order status data is invalid.")
  }

  return value.map((entry) => {
    if (
      !isRecord(entry) ||
      !orderStatuses.includes(entry.status as OrderStatus) ||
      !isNonNegativeSafeInteger(entry.count)
    ) {
      throw new Error("The manager order status data contains invalid entries.")
    }

    return {
      status: entry.status as OrderStatus,
      count: entry.count,
    }
  })
}

function parseSalesChart(value: unknown): ManagerSalesPoint[] {
  if (!Array.isArray(value)) {
    throw new Error("The manager sales chart response is invalid.")
  }

  return value.map((point) => {
    if (
      !isRecord(point) ||
      !isIsoDate(point.date) ||
      !isNonNegativeSafeInteger(point.orderCount) ||
      !isNonNegativeSafeInteger(point.revenue)
    ) {
      throw new Error("The manager sales chart contains invalid data.")
    }

    return {
      date: point.date,
      orderCount: point.orderCount,
      revenue: point.revenue,
    }
  })
}

function parseRecentOrder(value: unknown): ManagerRecentOrder {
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
    throw new Error("The manager overview contains an invalid recent order.")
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

function parseManagerOverview(value: unknown): ManagerOverview {
  if (
    !isRecord(value) ||
    !Array.isArray(value.ordersByStatus) ||
    !Array.isArray(value.salesChart) ||
    !Array.isArray(value.recentOrders)
  ) {
    throw new Error("The manager overview response is invalid.")
  }

  return {
    summary: parseManagerSummary(value.summary),
    ordersByStatus: parseOrdersByStatus(value.ordersByStatus),
    salesChart: parseSalesChart(value.salesChart),
    recentOrders: value.recentOrders.map(parseRecentOrder),
  }
}

function parseManagerProduct(value: unknown): ManagerProduct {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value._id) ||
    !isNonEmptyString(value.storeId) ||
    !isNonEmptyString(value.storeName) ||
    !isNonEmptyString(value.categoryId) ||
    !isNonEmptyString(value.categoryName) ||
    !isNonEmptyString(value.name) ||
    !isNonEmptyString(value.slug) ||
    typeof value.description !== "string" ||
    !isNonEmptyString(value.imageUrl) ||
    !isNonEmptyString(value.unit) ||
    !isPositiveSafeInteger(value.price) ||
    !isNonNegativeSafeInteger(value.stock) ||
    typeof value.isActive !== "boolean"
  ) {
    throw new Error("The manager product response is invalid.")
  }

  let image: URL
  try {
    image = new URL(value.imageUrl)
  } catch {
    throw new Error("The manager product response contains an invalid image URL.")
  }
  if (
    (image.protocol !== "http:" && image.protocol !== "https:") ||
    image.username.length > 0 ||
    image.password.length > 0
  ) {
    throw new Error(
      "The manager product response contains an unsupported image URL."
    )
  }

  let discountPrice: number | undefined
  if (value.discountPrice !== undefined && value.discountPrice !== null) {
    if (
      !isNonNegativeSafeInteger(value.discountPrice) ||
      value.discountPrice >= value.price
    ) {
      throw new Error(
        "The manager product response contains an invalid discount price."
      )
    }
    discountPrice = value.discountPrice
  }

  return {
    id: value._id,
    storeId: value.storeId,
    storeName: value.storeName,
    categoryId: value.categoryId,
    categoryName: value.categoryName,
    name: value.name,
    slug: value.slug,
    description: value.description,
    imageUrl: image.toString(),
    unit: value.unit,
    price: value.price,
    ...(discountPrice === undefined ? {} : { discountPrice }),
    stock: value.stock,
    isActive: value.isActive,
  }
}

function parseManagerProducts(value: unknown): ManagerProduct[] {
  if (!Array.isArray(value)) {
    throw new Error("The manager product list response is invalid.")
  }

  return value.map(parseManagerProduct)
}

function parsePaginationMeta(value: unknown, resource: string) {
  if (
    !isRecord(value) ||
    !isPositiveSafeInteger(value.page) ||
    !isPositiveSafeInteger(value.limit) ||
    !isNonNegativeSafeInteger(value.total) ||
    !isNonNegativeSafeInteger(value.totalPages)
  ) {
    throw new Error(`The manager ${resource} pagination response is invalid.`)
  }

  return {
    page: value.page,
    limit: value.limit,
    total: value.total,
    totalPages: value.totalPages,
  }
}

function parseManagerOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) {
    throw new Error("The manager order list response is invalid.")
  }

  return value.map(parseOrder)
}

export function getManagerOverview() {
  return apiGet("/manager/overview", parseManagerOverview)
}

export function getManagerProducts(query: ManagerProductListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })

  return apiGetWithMeta(
    `/manager/products?${params.toString()}`,
    parseManagerProducts
  ).then(({ data, meta }) => ({
    products: data,
    ...parsePaginationMeta(meta, "product"),
  }))
}

export function createManagerProduct(input: CreateManagerProductInput) {
  const body: Record<string, unknown> = {
    categoryId: input.categoryId,
    name: input.name,
    slug: input.slug,
    description: input.description,
    imageUrl: input.imageUrl,
    unit: input.unit,
    price: input.price,
    stock: input.stock,
  }
  if (input.discountPrice !== undefined) {
    body.discountPrice = input.discountPrice
  }

  return apiPost("/manager/products", body, parseManagerProduct)
}

export function updateManagerProduct(
  productId: string,
  input: UpdateManagerProductInput
) {
  const body: Record<string, unknown> = {}

  if (input.categoryId !== undefined) body.categoryId = input.categoryId
  if (input.name !== undefined) body.name = input.name
  if (input.slug !== undefined) body.slug = input.slug
  if (input.description !== undefined) body.description = input.description
  if (input.imageUrl !== undefined) body.imageUrl = input.imageUrl
  if (input.unit !== undefined) body.unit = input.unit
  if (input.price !== undefined) body.price = input.price
  if (input.discountPrice !== undefined) {
    body.discountPrice = input.discountPrice
  }
  if (input.stock !== undefined) body.stock = input.stock
  if (input.isActive !== undefined) body.isActive = input.isActive

  return apiPatch(
    `/manager/products/${encodeURIComponent(productId)}`,
    body,
    parseManagerProduct
  )
}

export function deactivateManagerProduct(productId: string) {
  return apiDelete(
    `/manager/products/${encodeURIComponent(productId)}`,
    () => undefined
  )
}

export function getManagerOrders(query: ManagerOrderListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })

  return apiGetWithMeta(
    `/manager/orders?${params.toString()}`,
    parseManagerOrders
  ).then(({ data, meta }) => ({
    orders: data,
    ...parsePaginationMeta(meta, "order"),
  }))
}

export function updateManagerOrderStatus(
  orderId: string,
  status: OrderStatus
) {
  return apiPatch(
    `/manager/orders/${encodeURIComponent(orderId)}/status`,
    { status },
    () => undefined
  )
}

export function getNextManagerOrderStatus(status: OrderStatus) {
  return forwardOrderStatuses[status] ?? null
}

export function canManagerCancelOrder(
  order: Pick<Order, "status" | "paymentStatus">
) {
  return (
    order.paymentStatus === "unpaid" &&
    (order.status === "pending" ||
      order.status === "confirmed" ||
      order.status === "processing")
  )
}
