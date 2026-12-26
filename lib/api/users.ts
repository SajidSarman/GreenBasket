import { apiGet, apiPatch, apiPost } from "@/lib/api/client"

export type UserRole = "customer" | "manager" | "admin"
export type RegistrationRole = Exclude<UserRole, "admin">
export type UserStatus = "pending" | "active" | "disabled"

export type SavedDeliveryAddress = {
  recipientName: string
  phone: string
  address: string
  city: string
  area: string
}

export type UserProfile = {
  name: string
  email: string
  photoUrl: string | null
  deliveryAddress: SavedDeliveryAddress | null
  role: UserRole
  status: UserStatus
}

export type UpdateUserProfileInput = {
  name?: string
  photoUrl?: string | null
  deliveryAddress?: SavedDeliveryAddress | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function parseSavedDeliveryAddress(value: unknown): SavedDeliveryAddress {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.recipientName) ||
    !isNonEmptyString(value.phone) ||
    !isNonEmptyString(value.address) ||
    !isNonEmptyString(value.city) ||
    !isNonEmptyString(value.area)
  ) {
    throw new Error("The user profile response contains an invalid address.")
  }

  return {
    recipientName: value.recipientName,
    phone: value.phone,
    address: value.address,
    city: value.city,
    area: value.area,
  }
}

function parseUserProfile(value: unknown): UserProfile {
  if (
    !isRecord(value) ||
    typeof value.name !== "string" ||
    typeof value.email !== "string" ||
    (value.photoUrl !== null && typeof value.photoUrl !== "string") ||
    (value.deliveryAddress !== null &&
      value.deliveryAddress !== undefined &&
      !isRecord(value.deliveryAddress)) ||
    (value.role !== "customer" &&
      value.role !== "manager" &&
      value.role !== "admin") ||
    (value.status !== "pending" &&
      value.status !== "active" &&
      value.status !== "disabled")
  ) {
    throw new Error("The user profile response is invalid.")
  }

  return {
    name: value.name,
    email: value.email,
    photoUrl: value.photoUrl,
    deliveryAddress:
      value.deliveryAddress === null || value.deliveryAddress === undefined
        ? null
        : parseSavedDeliveryAddress(value.deliveryAddress),
    role: value.role,
    status: value.status,
  }
}

export function getCurrentUserRole() {
  return getCurrentUserProfile().then((profile) => profile.role)
}

export function getCurrentUserProfile() {
  return apiGet("/users/me", parseUserProfile)
}

export function createBackendUser(requestedRole: RegistrationRole) {
  return apiPost("/users/me", { requestedRole }, parseUserProfile)
}

export function updateCurrentUserProfile(input: UpdateUserProfileInput) {
  const body: Record<string, unknown> = {}

  if (input.name !== undefined) {
    body.name = input.name
  }
  if (input.photoUrl !== undefined) {
    body.photoUrl = input.photoUrl
  }
  if (input.deliveryAddress !== undefined) {
    body.deliveryAddress =
      input.deliveryAddress === null
        ? null
        : {
            recipientName: input.deliveryAddress.recipientName,
            phone: input.deliveryAddress.phone,
            address: input.deliveryAddress.address,
            city: input.deliveryAddress.city,
            area: input.deliveryAddress.area,
          }
  }

  return apiPatch("/users/me", body, parseUserProfile)
}
