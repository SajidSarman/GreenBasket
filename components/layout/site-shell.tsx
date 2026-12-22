import type { ReactNode } from "react"

import { PublicFooter } from "@/components/layout/public-footer"
import { PublicNavbar } from "@/components/layout/public-navbar"

export function SiteShell({ children }: { children: ReactNode }) {
  // TODO: Populate role from GET /api/v1/users/me and cartCount from GET /api/v1/cart.
  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar role={null} cartCount={0} />
      <div className="flex flex-1 flex-col">{children}</div>
      <PublicFooter />
    </div>
  )
}
