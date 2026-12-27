import Link from "next/link"
import { Clock3, Mail, MapPin, Phone, Sprout } from "lucide-react"

import {
  FacebookIcon,
  InstagramIcon,
  XIcon,
  YoutubeIcon,
} from "@/components/social-icons"
import { PaymentMethodTile } from "@/components/layout/payment-method-tile"
import { ThemeToggle } from "@/components/theme-toggle"
import { publicSiteDetails } from "@/lib/public-site-constants"

const socialIcons = {
  Facebook: FacebookIcon,
  Instagram: InstagramIcon,
  YouTube: YoutubeIcon,
  X: XIcon,
}

const paymentMethods = [
  { name: "Cash on Delivery", icon: "banknote" as const },
  { name: "Mastercard", src: "/payments/mastercard.png" },
  { name: "Visa", src: "/payments/visa.png" },
]

export function PublicFooter() {
  return (
    <footer className="border-t border-border/80 bg-card">
      <div className="gb-container py-14 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          <div>
            <Link
              href="/"
              aria-label="GreenBasket home"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {/* <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"> */}
                <Sprout aria-hidden="true" className="size-5" strokeWidth={2.5} />
              {/* </span> */}
              <span className="font-heading text-lg font-bold tracking-tight sm:text-xl">
                GreenBasket
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted-foreground">
              Fresh finds from local stores, brought to your door with care.
            </p>
            <div
              aria-label="GreenBasket social media"
              className="mt-4 flex items-center gap-2"
            >
              {publicSiteDetails.socialLinks.map((social) => {
                const Icon = socialIcons[social.label]

                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${social.label} (demo link)`}
                    className="inline-flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Icon className="size-4" />
                  </a>
                )
              })}
            </div>
          </div>

          <nav aria-label="Footer navigation">
            <h2 className="font-heading text-lg font-semibold">Navigation</h2>
            <ul className="mt-4 space-y-3">
              <li>
                <Link
                  href="/"
                  className="rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/shop"
                  className="rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Shop
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className="font-heading text-lg font-semibold">Contact</h2>
            <ul className="mt-4 space-y-4">
              <li>
                <a
                  href={publicSiteDetails.phone.href}
                  className="inline-flex items-center gap-3 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Phone
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  <span>{publicSiteDetails.phone.display}</span>
                </a>
              </li>
              <li>
                <a
                  href={publicSiteDetails.email.href}
                  className="inline-flex items-center gap-3 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Mail
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  <span>{publicSiteDetails.email.display}</span>
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-lg font-semibold">
              Location &amp; Hours
            </h2>
            <ul className="mt-4 space-y-4">
              <li className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
                <MapPin
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-primary"
                />
                <span>{publicSiteDetails.address}</span>
              </li>
              <li className="flex items-start gap-3 text-sm leading-6 text-muted-foreground">
                <Clock3
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-primary"
                />
                <span>Delivery: {publicSiteDetails.deliveryHours}</span>
              </li>
            </ul>
            <section className="mt-6" aria-labelledby="payment-methods-heading">
              <h2
                id="payment-methods-heading"
                className="font-heading text-lg font-semibold"
              >
                Payment Methods
              </h2>

              <div
                role="group"
                aria-label="Accepted payment methods"
                className="mt-2 flex flex-wrap items-center gap-2"
              >
                {paymentMethods.map((paymentMethod) => (
                  <PaymentMethodTile
                    key={paymentMethod.name}
                    name={paymentMethod.name}
                    src={paymentMethod.src}
                    icon={paymentMethod.icon}
                  />
                ))}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Secure card payments by Stripe
              </p>
            </section>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-border/80 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} GreenBasket. All rights reserved.
          </p>
          <div className="flex items-center justify-between gap-4">
            <nav aria-label="Legal">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <li>
                  <Link
                    href="/terms"
                    className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    Terms
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    Privacy
                  </Link>
                </li>
              </ul>
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  )
}
