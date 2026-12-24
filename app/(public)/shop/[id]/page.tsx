import type { Metadata } from "next"

import { ProductDetails } from "@/components/products/product-details"

export const metadata: Metadata = {
  title: "Product details | GreenBasket",
}

export default async function ProductDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return <ProductDetails key={id} productId={id} />
}
