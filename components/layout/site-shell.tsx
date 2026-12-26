import type { ReactNode } from "react"

import { FloatingGroceryAssistant } from "@/components/customer/floating-grocery-assistant"
import { PublicFooter } from "@/components/layout/public-footer"
import { PublicNavbar } from "@/components/layout/public-navbar"

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <PublicNavbar />
      <div className="flex flex-1 flex-col">{children}</div>
      <PublicFooter />
      <FloatingGroceryAssistant />
    </div>
  )
}
