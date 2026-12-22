import type { ReactNode } from "react"

import { PublicFooter } from "@/components/layout/public-footer"
import { PublicNavbar } from "@/components/layout/public-navbar"

export default function PublicLayout({ children }: { children: ReactNode }) {
  // TODO: Populate role from GET /api/v1/users/me and cartCount from GET /api/v1/cart.
  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar role={null} cartCount={0} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  )
}
