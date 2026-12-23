import Link from "next/link"
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  PackageCheck,
  ShoppingBasket,
  Store,
  Tag,
} from "lucide-react"

import { Button } from "@/components/ui/button"

const reasons = [
  {
    icon: Store,
    title: "Know where it comes from",
    description:
      "Product cards show the participating store and category before you add anything to your basket.",
  },
  {
    icon: Tag,
    title: "See the price clearly",
    description:
      "Compare current prices and any listed discount before deciding what works for your shop.",
  },
  {
    icon: BadgeCheck,
    title: "Check availability first",
    description:
      "Stock status is shown with each product, so you can plan your basket with better information.",
  },
]

const shoppingSteps = [
  {
    number: "01",
    icon: ClipboardList,
    title: "Browse the catalogue",
    description:
      "Explore products and review their store, category, price, and availability.",
  },
  {
    number: "02",
    icon: ShoppingBasket,
    title: "Build your basket",
    description:
      "Add what you need and keep your grocery selection together in one place.",
  },
  {
    number: "03",
    icon: PackageCheck,
    title: "Choose how to order",
    description:
      "Continue to checkout when you are ready and provide the delivery details requested there.",
  },
]

export function WhyChooseGreenBasket() {
  return (
    <section
      className="gb-section bg-muted/50"
      aria-labelledby="why-greenbasket"
    >
      <div className="gb-container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="gb-eyebrow">A better-informed basket</p>
          <h2
            id="why-greenbasket"
            className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Why choose GreenBasket?
          </h2>
          <p className="mt-3 text-muted-foreground">
            Useful details up front make grocery shopping simpler to navigate.
          </p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {reasons.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon aria-hidden="true" className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export function HowItWorks() {
  return (
    <section className="gb-section" aria-labelledby="how-it-works">
      <div className="gb-container">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
          <div className="max-w-xl">
            <p className="gb-eyebrow">From browse to basket</p>
            <h2
              id="how-it-works"
              className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
            >
              A straightforward way to shop.
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              Take a look around, choose your groceries, and move to checkout
              when your basket is ready.
            </p>
            <Button
              render={<Link href="/shop" />}
              nativeButton={false}
              variant="outline"
              className="mt-6"
            >
              Start browsing
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>

          <ol className="grid gap-4 sm:grid-cols-3">
            {shoppingSteps.map(({ number, icon: Icon, title, description }) => (
              <li
                key={number}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-primary">
                    {number}
                  </span>
                  <Icon
                    aria-hidden="true"
                    className="size-5 text-muted-foreground"
                  />
                </div>
                <h3 className="mt-5 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
