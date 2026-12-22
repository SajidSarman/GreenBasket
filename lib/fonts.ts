import { Geist_Mono, Inter, Merriweather } from "next/font/google"

export const headingFont = Merriweather({
  subsets: ["latin"],
  variable: "--font-heading",
})

export const sansFont = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
})

export const monoFont = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})
