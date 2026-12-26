import type { Metadata } from "next"

import { AdminStoresPage } from "@/components/admin/admin-stores-page"

export const metadata: Metadata = {
  title: "Manage stores | GreenBasket",
}

export default function AdminStoresRoutePage() {
  return <AdminStoresPage />
}
