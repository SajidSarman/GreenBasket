import type { Metadata } from "next"

import { CheckoutPage } from "@/components/checkout/checkout-page"

export const metadata: Metadata = {
  title: "Checkout | GreenBasket",
}

export default function CheckoutRoute() {
  return <CheckoutPage />
}
