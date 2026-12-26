import type { Metadata } from "next"

import { OrderDetailPage } from "@/components/customer/order-detail-page"

export const metadata: Metadata = {
  title: "Order details | GreenBasket",
}

export default async function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return <OrderDetailPage key={id} orderId={id} />
}
