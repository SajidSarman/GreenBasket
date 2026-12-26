import type { Metadata } from "next"

import { AdminOrdersPage } from "@/components/admin/admin-orders-page"

export const metadata: Metadata = {
  title: "All orders | GreenBasket",
}

export default function AdminOrdersRoutePage() {
  return <AdminOrdersPage />
}
