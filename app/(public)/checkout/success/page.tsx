import type { Metadata } from "next"

import { CheckoutResultPage } from "@/components/checkout/checkout-result-page"

export const metadata: Metadata = {
  title: "Payment confirmation | GreenBasket",
}

type SearchParams = Record<string, string | string[] | undefined>

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const paymentSessionId = firstValue(params.session_id) ?? null

  return (
    <CheckoutResultPage
      variant="success"
      paymentSessionId={paymentSessionId}
    />
  )
}
