import type { ReactNode } from "react"

import { DashboardAccessGuard } from "@/components/dashboard/dashboard-access-guard"
import { requireServerSession } from "@/lib/auth-server"

export default async function ManagerLayout({
  children,
}: {
  children: ReactNode
}) {
  await requireServerSession("/manager/dashboard")

  return (
    <DashboardAccessGuard
      expectedRole="manager"
      callbackURL="/manager/dashboard"
    >
      {children}
    </DashboardAccessGuard>
  )
}
