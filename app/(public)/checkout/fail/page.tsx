import type { Metadata } from "next"

import { CheckoutResultPage } from "@/components/checkout/checkout-result-page"

export const metadata: Metadata = {
  title: "Payment issue | GreenBasket",
}

export default function CheckoutFailPage() {
  return <CheckoutResultPage variant="fail" />
}
