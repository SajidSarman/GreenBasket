import type { Metadata } from "next"

import { CheckoutResultPage } from "@/components/checkout/checkout-result-page"

export const metadata: Metadata = {
  title: "Payment cancelled | GreenBasket",
}

type SearchParams = Record<string, string | string[] | undefined>

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function CheckoutCancelPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const orderId = firstValue(params.orderId) ?? null

  return <CheckoutResultPage variant="cancel" orderId={orderId} />
}
