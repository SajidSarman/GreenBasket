import { apiGet, apiPost } from "@/lib/api/client"

export type UserRole = "customer" | "manager" | "admin"
export type RegistrationRole = Exclude<UserRole, "admin">
export type UserStatus = "pending" | "active" | "disabled"

export type UserProfile = {
  role: UserRole
  status: UserStatus
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseUserProfile(value: unknown): UserProfile {
  if (
    !isRecord(value) ||
    (value.role !== "customer" &&
      value.role !== "manager" &&
      value.role !== "admin") ||
    (value.status !== "pending" &&
      value.status !== "active" &&
      value.status !== "disabled")
  ) {
    throw new Error("The user profile response is invalid.")
  }

  return { role: value.role, status: value.status }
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
