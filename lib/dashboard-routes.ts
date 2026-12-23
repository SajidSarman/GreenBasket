import type { UserRole } from "@/lib/api/users"

export const dashboardPaths: Record<UserRole, string> = {
  customer: "/customer/dashboard",
  manager: "/manager/dashboard",
  admin: "/admin/dashboard",
}
