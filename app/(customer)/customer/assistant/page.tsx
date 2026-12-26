import type { Metadata } from "next"

import { GroceryAssistant } from "@/components/customer/grocery-assistant"

export const metadata: Metadata = {
  title: "Grocery assistant | GreenBasket",
}

export default function CustomerAssistantPage() {
  return <GroceryAssistant />
}
