import type { Metadata } from "next"

import { ManagerOrdersPage } from "@/components/manager/manager-orders-page"

export const metadata: Metadata = {
  title: "Store orders | GreenBasket",
}

export default function ManagerOrdersRoutePage() {
  return <ManagerOrdersPage />
}
