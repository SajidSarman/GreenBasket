import type { Metadata } from "next"

import { AdminCategoriesPage } from "@/components/admin/admin-categories-page"

export const metadata: Metadata = {
  title: "Manage categories | GreenBasket",
}

export default function AdminCategoriesRoutePage() {
  return <AdminCategoriesPage />
}
