import type { Metadata } from "next"

import { MyOrdersPage } from "@/components/customer/my-orders-page"

export const metadata: Metadata = {
  title: "My orders | GreenBasket",
}

export default function CustomerOrdersPage() {
  return <MyOrdersPage />
}
