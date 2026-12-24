import { apiPublicGet, apiPublicGetWithMeta } from "@/lib/api/client"

export type Product = {
  id: string
  storeId: string
  categoryId: string
  storeName: string
  categoryName: string
  name: string
  description: string
  imageUrl: string
  unit: string
  price: number
  discountPrice?: number
  stock: number
}

export type ProductCategory = {
  id: string
  name: string
}

export type ProductListFilters = {
  q: string
  category?: string
  minPrice?: number
  maxPrice?: number
  availability?: "in_stock" | "out_of_stock"
  page: number
  limit: number
}

export type ProductListPage = {
  products: Product[]
  page: number
  limit: number
  total: number
  totalPages: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isSafeInteger(value: unknown, minimum: number): value is number {
  return (
    typeof value === "number" && Number.isSafeInteger(value) && value >= minimum
  )
}

function parseProduct(value: unknown): Product {
  if (!isRecord(value)) {
    throw new Error(
      "The product response is missing required catalogue fields."
    )
  }

  const id = value._id
  const storeId = value.storeId
  const categoryId = value.categoryId
  const storeName = value.storeName
  const categoryName = value.categoryName
  const name = value.name
  const description = value.description
  const imageUrl = value.imageUrl
  const unit = value.unit
  const price = value.price
  const stock = value.stock

  if (!isNonEmptyString(id)) {
    throw new Error("The product response is missing a valid _id.")
  }
  if (!isNonEmptyString(storeId)) {
    throw new Error("The product response is missing a valid storeId.")
  }
  if (!isNonEmptyString(categoryId)) {
    throw new Error("The product response is missing a valid categoryId.")
  }
  if (!isNonEmptyString(storeName)) {
    throw new Error("The product response is missing a valid storeName.")
  }
  if (!isNonEmptyString(categoryName)) {
    throw new Error("The product response is missing a valid categoryName.")
  }
  if (!isNonEmptyString(name)) {
    throw new Error("The product response is missing a valid name.")
  }
  if (typeof description !== "string") {
    throw new Error("The product response is missing a valid description.")
  }
  if (!isNonEmptyString(imageUrl)) {
    throw new Error("The product response is missing a valid imageUrl.")
  }
  if (!isNonEmptyString(unit)) {
    throw new Error("The product response is missing a valid unit.")
  }
  if (!isSafeInteger(price, 1)) {
    throw new Error("The product response is missing a valid poisha price.")
  }
  if (!isSafeInteger(stock, 0)) {
    throw new Error("The product response is missing a valid stock value.")
  }

  let image: URL
  try {
    image = new URL(imageUrl)
  } catch {
    throw new Error("The product response contains an invalid image URL.")
  }
  if (
    (image.protocol !== "http:" && image.protocol !== "https:") ||
    image.username.length > 0 ||
    image.password.length > 0
  ) {
    throw new Error("The product response contains an unsupported image URL.")
  }

  let discountPrice: number | undefined
  if (value.discountPrice !== undefined && value.discountPrice !== null) {
    const candidateDiscountPrice = value.discountPrice
    if (
      !isSafeInteger(candidateDiscountPrice, 0) ||
      candidateDiscountPrice >= price
    ) {
      throw new Error(
        "The product response contains an invalid discount price."
      )
    }
    discountPrice = candidateDiscountPrice
  }

  return {
    id,
    storeId,
    categoryId,
    storeName,
    categoryName,
    name,
    description,
    imageUrl: image.toString(),
    unit,
    price,
    ...(discountPrice === undefined ? {} : { discountPrice }),
    stock,
  }
}

function parseProducts(value: unknown): Product[] {
  if (!Array.isArray(value)) {
    throw new Error("The product list response is invalid.")
  }

  return value.map(parseProduct)
}

function parseCategories(value: unknown): ProductCategory[] {
  const categories =
    isRecord(value) && Array.isArray(value.items) ? value.items : value

  if (!Array.isArray(categories)) {
    throw new Error("The category list response is invalid.")
  }

  return categories.map((category) => {
    if (
      !isRecord(category) ||
      !isNonEmptyString(category._id) ||
      !isNonEmptyString(category.name)
    ) {
      throw new Error("The category response is missing a valid _id or name.")
    }

    return { id: category._id, name: category.name }
  })
}

function parsePaginationMeta(value: unknown) {
  if (
    !isRecord(value) ||
    !isSafeInteger(value.page, 1) ||
    !isSafeInteger(value.limit, 1) ||
    !isSafeInteger(value.total, 0) ||
    !isSafeInteger(value.totalPages, 0)
  ) {
    throw new Error("The product pagination response is invalid.")
  }

  return {
    page: value.page,
    limit: value.limit,
    total: value.total,
    totalPages: value.totalPages,
  }
}

export function getProductCategories() {
  const query = new URLSearchParams({
    limit: "100",
    sort: "name:asc",
  })

  return apiPublicGet(`/categories?${query.toString()}`, parseCategories)
}

export function getShopProducts(filters: ProductListFilters) {
  const query = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    sort: "createdAt:desc",
  })

  if (filters.q) query.set("q", filters.q)
  if (filters.category) query.set("category", filters.category)
  if (filters.minPrice !== undefined) {
    query.set("minPrice", String(filters.minPrice))
  }
  if (filters.maxPrice !== undefined) {
    query.set("maxPrice", String(filters.maxPrice))
  }
  if (filters.availability) {
    query.set("availability", filters.availability)
  }

  return apiPublicGetWithMeta(
    `/products?${query.toString()}`,
    parseProducts
  ).then(({ data, meta }) => ({
    products: data,
    ...parsePaginationMeta(meta),
  }))
}

export function getProductById(productId: string) {
  return apiPublicGet(`/products/${encodeURIComponent(productId)}`, parseProduct)
}

export function getFeaturedProducts() {
  return apiPublicGet("/products?sort=createdAt%3Adesc&limit=4", parseProducts)
}

export function getSpecialOfferProducts() {
  return apiPublicGet(
    "/products?hasDiscount=true&sort=createdAt%3Adesc&limit=4",
    parseProducts
  )
}
