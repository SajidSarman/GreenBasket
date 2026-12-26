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
  icons: [
    { url: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
    { url: "/favicon-512.png", sizes: "512x512" },
    { url: "/favicon-192.png", sizes: "192x192" },
    { url: "/favicon-32.png", sizes: "32x32" },
    { url: "/favicon-16.png", sizes: "16x16" },
  ],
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
