import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Privacy | GreenBasket",
}

export default function PrivacyPage() {
  return (
    <main className="gb-section flex-1 py-10 sm:py-14 lg:py-16">
      <article className="gb-container max-w-3xl">
        <p className="gb-eyebrow">Student project demo</p>
        <h1 className="mt-2 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Privacy
        </h1>
        <p className="mt-5 leading-7 text-muted-foreground">
          This page describes information used by the current GreenBasket demo.
          Please do not enter real payment details or highly sensitive personal
          information.
        </p>

        <section className="mt-8 space-y-3">
          <h2 className="font-heading text-xl font-semibold">
            Account information
          </h2>
          <p className="leading-7 text-muted-foreground">
            Email registration asks for your name, email address, and password;
            a profile photo URL is optional. Registration also sends your
            selected account type to the GreenBasket API. You can also choose
            Google sign-in, which is handled with Google.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-heading text-xl font-semibold">
            Browsing and cart requests
          </h2>
          <p className="leading-7 text-muted-foreground">
            Product searches and filters are sent with catalogue requests.
            Signed-in profile and cart requests include the information needed
            by the API, such as product identifiers and quantities.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="font-heading text-xl font-semibold">
            External services and demo limits
          </h2>
          <p className="leading-7 text-muted-foreground">
            Google provides the optional sign-in service, and some grocery
            imagery is sourced from Unsplash. The frontend does not collect
            card details; the payment-method display is informational demo
            content. This page does not specify backend data-retention
            practices.
          </p>
        </section>
      </article>
    </main>
  )
}
