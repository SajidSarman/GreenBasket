import type { ReactNode } from "react"

import { DashboardAccessGuard } from "@/components/dashboard/dashboard-access-guard"
import { requireServerSession } from "@/lib/auth-server"

export default async function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  await requireServerSession("/admin/dashboard")

  return (
    <DashboardAccessGuard
      expectedRole="admin"
      callbackURL="/admin/dashboard"
    >
      {children}
    </DashboardAccessGuard>
  )
}
