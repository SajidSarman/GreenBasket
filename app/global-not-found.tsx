import type { Metadata } from "next"

import "./globals.css"
import { NotFoundContent } from "@/components/states/not-found-content"
import { SiteShell } from "@/components/layout/site-shell"
import { ThemeProvider } from "@/components/theme-provider"
import { headingFont, sansFont } from "@/lib/fonts"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "404 | GreenBasket",
  description: "The page you requested could not be found.",
}

export default function GlobalNotFound() {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        "font-sans",
        sansFont.variable,
        headingFont.variable
      )}
    >
      <body className="min-h-svh bg-background text-foreground">
        <ThemeProvider>
          <SiteShell>
            <NotFoundContent />
          </SiteShell>
        </ThemeProvider>
      </body>
    </html>
  )
}
