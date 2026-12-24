import { Suspense } from "react"

import { ShopPage, ShopPageSkeleton } from "@/components/shop/shop-page"

export default function ShopRoute() {
  return (
    <Suspense fallback={<ShopPageSkeleton />}>
      <ShopPage />
    </Suspense>
  )
}
