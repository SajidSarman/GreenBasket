import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Terms | GreenBasket",
}

export default function TermsPage() {
  return (
    <main className="gb-section flex-1 py-10 sm:py-14 lg:py-16">
      <article className="gb-container max-w-3xl">
        <p className="gb-eyebrow">Student project demo</p>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Terms of use
        </h1>
        <p className="mt-5 leading-7 text-muted-foreground">
          GreenBasket demonstrates a grocery marketplace and is not a live
          retail or delivery service. Product, store, price, stock, and delivery
          information comes from the project API and may change.
        </p>

        <section className="mt-8 space-y-3">
          <h2 className="font-heading text-xl font-semibold">Using the demo</h2>
          <p className="leading-7 text-muted-foreground">
            Email and Google sign-in are available for demonstration. Use only
            accounts you control, and do not enter real payment details or
            highly sensitive information.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-heading text-xl font-semibold">
            Cart and order information
          </h2>
          <p className="leading-7 text-muted-foreground">
            The backend API determines product prices, stock, and order status.
            Customers may request cancellation only for unpaid orders that are
            still pending. Stripe orders may also require the checkout session
            to be confirmed expired. Paid orders cannot be cancelled. The
            payment-method display is demo information and does not guarantee
            that a payment option is available.
          </p>
        </section>

        <p className="mt-8 text-sm text-muted-foreground">
          These notes describe a student project demo and are not legal advice.
        </p>
      </article>
    </main>
  )
}
