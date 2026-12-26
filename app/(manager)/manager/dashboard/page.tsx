import type { Metadata } from "next"

import { ManagerOverview } from "@/components/manager/manager-overview"

export const metadata: Metadata = {
  title: "Manager dashboard | GreenBasket",
}

export default function ManagerDashboardPage() {
  return <ManagerOverview />
}
