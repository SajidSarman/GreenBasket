import { apiPublicGet } from "@/lib/api/client"

export type Store = {
  id: string
  name: string
  slug: string
  description: string
  address: string | null
  contact: string | null
  status: "active" | "inactive"
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function parseOptionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== "string") {
    throw new Error(`The store response contains an invalid ${field}.`)
  }

  return value.trim() ? value : null
}

function parseStore(value: unknown): Store {
  if (!isRecord(value)) {
    throw new Error("The store response is invalid.")
  }
  if (!isNonEmptyString(value._id)) {
    throw new Error("The store response is missing a valid _id.")
  }
  if (!isNonEmptyString(value.name)) {
    throw new Error("The store response is missing a valid name.")
  }
  if (!isNonEmptyString(value.slug)) {
    throw new Error("The store response is missing a valid slug.")
  }
  if (value.status !== "active" && value.status !== "inactive") {
    throw new Error("The store response contains an invalid status.")
  }

  return {
    id: value._id,
    name: value.name,
    slug: value.slug,
    description: parseOptionalText(value.description, "description") ?? "",
    address: parseOptionalText(value.address, "address"),
    contact: parseOptionalText(value.contact, "contact"),
    status: value.status,
  }
}

export function getStoreById(storeId: string) {
  return apiPublicGet(`/stores/${encodeURIComponent(storeId)}`, parseStore)
}
