import { apiGet } from "@/lib/api/client"

export type UserRole = "customer" | "manager" | "admin"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function parseUserRole(value: unknown): UserRole {
  if (
    !isRecord(value) ||
    (value.role !== "customer" &&
      value.role !== "manager" &&
      value.role !== "admin")
  ) {
    throw new Error("The current user profile returned an unsupported role.")
  }

  return value.role
}

export function getCurrentUserRole() {
  return apiGet("/users/me", parseUserRole)
}
