import type { Metadata } from "next"

import { AdminManagersPage } from "@/components/admin/admin-managers-page"

export const metadata: Metadata = {
  title: "Manage managers | GreenBasket",
}

export default function AdminManagersRoutePage() {
  return <AdminManagersPage />
}
