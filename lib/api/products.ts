import { apiPublicGet } from "@/lib/api/client"

export type Product = {
  id: string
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
  if (value.discountPrice !== undefined) {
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

export function getFeaturedProducts() {
  return apiPublicGet("/products?sort=createdAt%3Adesc&limit=4", parseProducts)
}

export function getSpecialOfferProducts() {
  return apiPublicGet(
    "/products?hasDiscount=true&sort=createdAt%3Adesc&limit=4",
    parseProducts
  )
}
