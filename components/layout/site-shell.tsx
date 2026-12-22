import type { ReactNode } from "react"

import { PublicFooter } from "@/components/layout/public-footer"
import { PublicNavbar } from "@/components/layout/public-navbar"

export function SiteShell({ children }: { children: ReactNode }) {
  // TODO: Populate cartCount from GET /api/v1/cart.
  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar cartCount={0} />
      <div className="flex flex-1 flex-col">{children}</div>
      <PublicFooter />
    </div>
  )
}
