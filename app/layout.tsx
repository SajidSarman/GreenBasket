import type { Metadata } from "next"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/toast"
import { headingFont, monoFont, sansFont } from "@/lib/fonts"
import { SiteShell } from "@/components/layout/site-shell"

export const metadata: Metadata = {
  title: "GreenBasket",
  description: "A smart marketplace for fresh groceries and local delivery.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        monoFont.variable,
        "font-sans",
        sansFont.variable,
        headingFont.variable
      )}
    >
      <body>
        <TooltipProvider>
          <ThemeProvider>
            <Toaster>
              <SiteShell>{children}</SiteShell>
            </Toaster>
          </ThemeProvider>
        </TooltipProvider>
      </body>
    </html>
  )
}
