"use client"

import "./globals.css"
import { SiteShell } from "@/components/layout/site-shell"
import { ThemeProvider } from "@/components/theme-provider"
import { RouteErrorState } from "@/components/states/route-error-state"
import { headingFont, sansFont } from "@/lib/fonts"
import { cn } from "@/lib/utils"

type GlobalErrorProps = {
  error: Error & { digest?: string }
  retry: () => void
}

export default function GlobalError({ error, retry }: GlobalErrorProps) {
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
        <title>GreenBasket | Something went wrong</title>
        <ThemeProvider>
          <SiteShell>
            <RouteErrorState retry={retry} errorReference={error.digest} />
          </SiteShell>
        </ThemeProvider>
      </body>
    </html>
  )
}
