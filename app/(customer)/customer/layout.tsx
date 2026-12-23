import type { ReactNode } from "react"

import { DashboardAccessGuard } from "@/components/dashboard/dashboard-access-guard"
import { requireServerSession } from "@/lib/auth-server"

export default async function CustomerLayout({
  children,
}: {
  children: ReactNode
}) {
  await requireServerSession("/customer/dashboard")

  return (
    <DashboardAccessGuard
      expectedRole="customer"
      callbackURL="/customer/dashboard"
    >
      {children}
    </DashboardAccessGuard>
  )
}
