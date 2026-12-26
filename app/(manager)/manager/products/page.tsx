import type { Metadata } from "next"

import { ManagerProductsPage } from "@/components/manager/manager-products-page"

export const metadata: Metadata = {
  title: "Manage products | GreenBasket",
}

export default function ManagerProductsRoutePage() {
  return <ManagerProductsPage />
}
