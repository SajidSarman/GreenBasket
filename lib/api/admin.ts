import { apiGet, apiGetWithMeta, apiPatch, apiPost } from "@/lib/api/client"
import {
  parseOrder,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/api/orders"

export type AdminOverviewSummary = {
  totalUsers: number
  totalCustomers: number
  totalManagers: number
  pendingManagers: number
  totalStores: number
  totalCategories: number
  totalProducts: number
  totalOrders: number
  paidRevenue: number
  currency: string
}

export type AdminOverviewOrderStatusCount = {
  status: OrderStatus
  count: number
}

export type AdminSalesPoint = {
  date: string
  orderCount: number
  revenue: number
}

export type AdminOverview = {
  summary: AdminOverviewSummary
  ordersByStatus: AdminOverviewOrderStatusCount[]
  salesChart: AdminSalesPoint[]
}

export type AdminManagerStatus = "pending" | "active" | "disabled"

export type AdminManager = {
  id: string
  name: string
  email: string
  photoUrl: string | null
  role: "manager"
  status: AdminManagerStatus
  storeId: string | null
  storeName: string | null
  createdAt: string
}

export type AdminStoreStatus = "active" | "inactive"

export type AdminStore = {
  id: string
  name: string
  slug: string
  description: string | null
  address: string | null
  contact: string | null
  status: AdminStoreStatus
  managerId: string
  createdAt: string
  updatedAt: string
}

export type CreateAdminStoreInput = {
  name: string
  slug: string
  managerId: string
  description?: string | null
  address?: string | null
  contact?: string | null
  status?: AdminStoreStatus
}

export type UpdateAdminStoreInput = {
  name?: string
  slug?: string
  managerId?: string
  description?: string | null
  address?: string | null
  contact?: string | null
  status?: AdminStoreStatus
}

export type AdminCategory = {
  id: string
  name: string
  slug: string
  description: string | null
  imageUrl: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type AdminCategorySort = "createdAt:desc" | "name:asc" | "name:desc"

export type AdminCategoryListQuery = {
  page: number
  limit: number
  q: string
  sort: AdminCategorySort
}

export type AdminCategoryPage = {
  categories: AdminCategory[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type CreateAdminCategoryInput = {
  name: string
  slug: string
  description?: string | null
  imageUrl?: string | null
}

export type UpdateAdminCategoryInput = {
  name?: string
  slug?: string
  description?: string | null
  imageUrl?: string | null
}

export type AdminTransaction = {
  id: string
  orderId: string
  orderNumber: string
  customerId: string
  storeId: string
  paymentMethod: PaymentMethod
  amount: number
  currency: string
  paymentStatus: PaymentStatus
  providerReference: string | null
  createdAt: string
  paidAt: string | null
}

export type AdminTransactionListQuery = {
  page: number
  limit: number
  paymentStatus?: PaymentStatus
}

export type AdminTransactionPage = {
  transactions: AdminTransaction[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export type AdminOrderListQuery = {
  page: number
  limit: number
}

export type AdminOrderListPage = {
  orders: Order[]
  page: number
  limit: number
  total: number
  totalPages: number
}

type PaginationMeta = {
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

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function isDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value))
}

function parsePaginationMeta(value: unknown, resource: string): PaginationMeta {
  if (
    !isRecord(value) ||
    !isPositiveSafeInteger(value.page) ||
    !isPositiveSafeInteger(value.limit) ||
    !isNonNegativeSafeInteger(value.total) ||
    !isNonNegativeSafeInteger(value.totalPages)
  ) {
    throw new Error(`The admin ${resource} pagination response is invalid.`)
  }

  return {
    page: value.page,
    limit: value.limit,
    total: value.total,
    totalPages: value.totalPages,
  }
}

function parseNullableText(
  value: unknown,
  resource: string,
  field: string
): string | null {
  if (value === null) return null
  if (typeof value !== "string") {
    throw new Error(
      `The admin ${resource} response contains an invalid ${field}.`
    )
  }

  return value
}

function parseNullableHttpUrl(
  value: unknown,
  resource: string,
  field: string
): string | null {
  if (value === null) return null
  if (typeof value !== "string") {
    throw new Error(
      `The admin ${resource} response contains an invalid ${field}.`
    )
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error(
      `The admin ${resource} response contains an invalid ${field}.`
    )
  }
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username.length > 0 ||
    url.password.length > 0
  ) {
    throw new Error(
      `The admin ${resource} response contains an unsupported ${field}.`
    )
  }

  return value
}

function parseAdminSummary(value: unknown): AdminOverviewSummary {
  if (
    !isRecord(value) ||
    !isNonNegativeSafeInteger(value.totalUsers) ||
    !isNonNegativeSafeInteger(value.totalCustomers) ||
    !isNonNegativeSafeInteger(value.totalManagers) ||
    !isNonNegativeSafeInteger(value.pendingManagers) ||
    !isNonNegativeSafeInteger(value.totalStores) ||
    !isNonNegativeSafeInteger(value.totalCategories) ||
    !isNonNegativeSafeInteger(value.totalProducts) ||
    !isNonNegativeSafeInteger(value.totalOrders) ||
    !isNonNegativeSafeInteger(value.paidRevenue) ||
    !isNonEmptyString(value.currency)
  ) {
    throw new Error("The admin overview summary is invalid.")
  }

  return {
    totalUsers: value.totalUsers,
    totalCustomers: value.totalCustomers,
    totalManagers: value.totalManagers,
    pendingManagers: value.pendingManagers,
    totalStores: value.totalStores,
    totalCategories: value.totalCategories,
    totalProducts: value.totalProducts,
    totalOrders: value.totalOrders,
    paidRevenue: value.paidRevenue,
    currency: value.currency,
  }
}

function parseOrdersByStatus(value: unknown): AdminOverviewOrderStatusCount[] {
  if (!Array.isArray(value)) {
    throw new Error("The admin order status data is invalid.")
  }

  return value.map((entry) => {
    if (
      !isRecord(entry) ||
      !orderStatuses.includes(entry.status as OrderStatus) ||
      !isNonNegativeSafeInteger(entry.count)
    ) {
      throw new Error("The admin order status data contains invalid entries.")
    }

    return {
      status: entry.status as OrderStatus,
      count: entry.count,
    }
  })
}

function parseSalesChart(value: unknown): AdminSalesPoint[] {
  if (!Array.isArray(value)) {
    throw new Error("The admin sales chart response is invalid.")
  }

  return value.map((point) => {
    if (
      !isRecord(point) ||
      !isIsoDate(point.date) ||
      !isNonNegativeSafeInteger(point.orderCount) ||
      !isNonNegativeSafeInteger(point.revenue)
    ) {
      throw new Error("The admin sales chart contains invalid data.")
    }

    return {
      date: point.date,
      orderCount: point.orderCount,
      revenue: point.revenue,
    }
  })
}

function parseAdminOverview(value: unknown): AdminOverview {
  if (
    !isRecord(value) ||
    !Array.isArray(value.ordersByStatus) ||
    !Array.isArray(value.salesChart)
  ) {
    throw new Error("The admin overview response is invalid.")
  }

  return {
    summary: parseAdminSummary(value.summary),
    ordersByStatus: parseOrdersByStatus(value.ordersByStatus),
    salesChart: parseSalesChart(value.salesChart),
  }
}

function parseAdminManager(value: unknown): AdminManager {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.name) ||
    !isNonEmptyString(value.email) ||
    (value.photoUrl !== null && typeof value.photoUrl !== "string") ||
    value.role !== "manager" ||
    (value.status !== "pending" &&
      value.status !== "active" &&
      value.status !== "disabled") ||
    (value.storeId !== null && !isNonEmptyString(value.storeId)) ||
    (value.storeName !== null && !isNonEmptyString(value.storeName)) ||
    !isDateString(value.createdAt)
  ) {
    throw new Error("The admin manager response is invalid.")
  }

  return {
    id: value.id,
    name: value.name,
    email: value.email,
    photoUrl: value.photoUrl,
    role: "manager",
    status: value.status,
    storeId: value.storeId,
    storeName: value.storeName,
    createdAt: value.createdAt,
  }
}

function parseAdminManagers(value: unknown): AdminManager[] {
  if (!Array.isArray(value)) {
    throw new Error("The admin manager list response is invalid.")
  }

  return value.map(parseAdminManager)
}

function parseAdminStore(value: unknown): AdminStore {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value._id) ||
    !isNonEmptyString(value.name) ||
    !isNonEmptyString(value.slug) ||
    !isNonEmptyString(value.managerId) ||
    (value.status !== "active" && value.status !== "inactive") ||
    !isDateString(value.createdAt) ||
    !isDateString(value.updatedAt)
  ) {
    throw new Error("The admin store response is invalid.")
  }

  return {
    id: value._id,
    name: value.name,
    slug: value.slug,
    description: parseNullableText(value.description, "store", "description"),
    address: parseNullableText(value.address, "store", "address"),
    contact: parseNullableText(value.contact, "store", "contact"),
    status: value.status,
    managerId: value.managerId,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function parseAdminStores(value: unknown): AdminStore[] {
  if (!Array.isArray(value)) {
    throw new Error("The admin store list response is invalid.")
  }

  return value.map(parseAdminStore)
}

function parseAdminCategory(value: unknown): AdminCategory {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value._id) ||
    !isNonEmptyString(value.name) ||
    !isNonEmptyString(value.slug) ||
    typeof value.isActive !== "boolean" ||
    !isDateString(value.createdAt) ||
    !isDateString(value.updatedAt)
  ) {
    throw new Error("The admin category response is invalid.")
  }

  return {
    id: value._id,
    name: value.name,
    slug: value.slug,
    description: parseNullableText(value.description, "category", "description"),
    imageUrl: parseNullableHttpUrl(value.imageUrl, "category", "imageUrl"),
    isActive: value.isActive,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function parseAdminCategoryPage(data: unknown): AdminCategoryPage {
  if (!isRecord(data) || !Array.isArray(data.items)) {
    throw new Error("The admin category list response is invalid.")
  }

  return {
    categories: data.items.map(parseAdminCategory),
    ...parsePaginationMeta(data, "category"),
  }
}

function parseAdminTransaction(value: unknown): AdminTransaction {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.orderId) ||
    !isNonEmptyString(value.orderNumber) ||
    !isNonEmptyString(value.customerId) ||
    !isNonEmptyString(value.storeId) ||
    (value.paymentMethod !== "stripe" &&
      value.paymentMethod !== "cash_on_delivery") ||
    !isNonNegativeSafeInteger(value.amount) ||
    !isNonEmptyString(value.currency) ||
    (value.paymentStatus !== "unpaid" && value.paymentStatus !== "paid") ||
    (value.providerReference !== null &&
      !isNonEmptyString(value.providerReference)) ||
    !isDateString(value.createdAt) ||
    (value.paidAt !== null && !isDateString(value.paidAt))
  ) {
    throw new Error("The admin transaction response is invalid.")
  }

  return {
    id: value.id,
    orderId: value.orderId,
    orderNumber: value.orderNumber,
    customerId: value.customerId,
    storeId: value.storeId,
    paymentMethod: value.paymentMethod,
    amount: value.amount,
    currency: value.currency,
    paymentStatus: value.paymentStatus,
    providerReference: value.providerReference,
    createdAt: value.createdAt,
    paidAt: value.paidAt,
  }
}

function parseAdminTransactions(value: unknown): AdminTransaction[] {
  if (!Array.isArray(value)) {
    throw new Error("The admin transaction list response is invalid.")
  }

  return value.map(parseAdminTransaction)
}

function parseAdminOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) {
    throw new Error("The admin order list response is invalid.")
  }

  return value.map(parseOrder)
}

function buildAdminStoreChanges(input: UpdateAdminStoreInput) {
  const body: Record<string, unknown> = {}

  if (input.name !== undefined) body.name = input.name
  if (input.slug !== undefined) body.slug = input.slug
  if (input.managerId !== undefined) body.managerId = input.managerId
  if (input.description !== undefined) body.description = input.description
  if (input.address !== undefined) body.address = input.address
  if (input.contact !== undefined) body.contact = input.contact
  if (input.status !== undefined) body.status = input.status

  return body
}

function buildAdminCategoryChanges(input: UpdateAdminCategoryInput) {
  const body: Record<string, unknown> = {}

  if (input.name !== undefined) body.name = input.name
  if (input.slug !== undefined) body.slug = input.slug
  if (input.description !== undefined) {
    body.description = input.description
  }
  if (input.imageUrl !== undefined) body.imageUrl = input.imageUrl

  return body
}

export function getAdminOverview() {
  return apiGet("/admin/overview", parseAdminOverview)
}

export function getAdminManagers() {
  return apiGet("/admin/managers", parseAdminManagers)
}

export function activateAdminManager(managerId: string) {
  return apiPatch(
    `/admin/managers/${encodeURIComponent(managerId)}/activate`,
    undefined,
    parseAdminManager
  )
}

export function disableAdminManager(managerId: string) {
  return apiPatch(
    `/admin/managers/${encodeURIComponent(managerId)}/disable`,
    undefined,
    parseAdminManager
  )
}

export function getAdminStores() {
  return apiGet("/admin/stores", parseAdminStores)
}

export function createAdminStore(input: CreateAdminStoreInput) {
  const body: Record<string, unknown> = {
    name: input.name,
    slug: input.slug,
    managerId: input.managerId,
  }
  if (input.description) body.description = input.description
  if (input.address) body.address = input.address
  if (input.contact) body.contact = input.contact
  if (input.status !== undefined) body.status = input.status

  return apiPost("/admin/stores", body, parseAdminStore)
}

export function updateAdminStore(
  storeId: string,
  input: UpdateAdminStoreInput
) {
  return apiPatch(
    `/admin/stores/${encodeURIComponent(storeId)}`,
    buildAdminStoreChanges(input),
    parseAdminStore
  )
}

export function getAdminCategories(query: AdminCategoryListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
    sort: query.sort,
  })
  const q = query.q.trim()
  if (q) params.set("q", q)

  return apiGet(
    `/admin/categories?${params.toString()}`,
    parseAdminCategoryPage
  )
}

export function createAdminCategory(input: CreateAdminCategoryInput) {
  const body: Record<string, unknown> = {
    name: input.name,
    slug: input.slug,
  }
  if (input.description) body.description = input.description
  if (input.imageUrl) body.imageUrl = input.imageUrl

  return apiPost("/admin/categories", body, parseAdminCategory)
}

export function updateAdminCategory(
  categoryId: string,
  input: UpdateAdminCategoryInput
) {
  return apiPatch(
    `/admin/categories/${encodeURIComponent(categoryId)}`,
    buildAdminCategoryChanges(input),
    parseAdminCategory
  )
}

export function deactivateAdminCategory(categoryId: string) {
  return apiPatch(
    `/admin/categories/${encodeURIComponent(categoryId)}/deactivate`,
    undefined,
    parseAdminCategory
  )
}

export function getAdminOrders(query: AdminOrderListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })

  return apiGetWithMeta(`/orders?${params.toString()}`, parseAdminOrders).then(
    ({ data, meta }) => ({
      orders: data,
      ...parsePaginationMeta(meta, "order"),
    })
  )
}

export function getAdminTransactions(query: AdminTransactionListQuery) {
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit),
  })
  if (query.paymentStatus) {
    params.set("paymentStatus", query.paymentStatus)
  }

  return apiGetWithMeta(
    `/admin/transactions?${params.toString()}`,
    parseAdminTransactions
  ).then(({ data, meta }) => ({
    transactions: data,
    ...parsePaginationMeta(meta, "transaction"),
  }))
}
