"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ArrowRight, PackageOpen } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  ProductCard,
  ProductCardSkeleton,
} from "@/components/products/product-card"
import {
  getFeaturedProducts,
  getSpecialOfferProducts,
  type Product,
} from "@/lib/api/products"
import { authClient } from "@/lib/auth-client"

type CollectionKind = "featured" | "offers"
type CollectionState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; products: Product[] }

const collectionDetails: Record<
  CollectionKind,
  {
    eyebrow: string
    title: string
    description: string
    emptyMessage: string
    viewAllLabel: string
  }
> = {
  featured: {
    eyebrow: "Fresh from the marketplace",
    title: "Featured products",
    description:
      "Recently added groceries, straight from participating stores.",
    emptyMessage:
      "There are no products to feature right now. Check back soon.",
    viewAllLabel: "Browse the shop",
  },
  offers: {
    eyebrow: "Good finds, special prices",
    title: "Special offers",
    description: "Browse current products with a discounted price.",
    emptyMessage: "No discounted products are available right now.",
    viewAllLabel: "Explore all groceries",
  },
}

export function ProductCollection({ kind }: { kind: CollectionKind }) {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState<{
    attempt: number
    state: Exclude<CollectionState, { status: "loading" }>
  } | null>(null)
  const state =
    result?.attempt === retryCount
      ? result.state
      : ({ status: "loading" } as const)
  const details = collectionDetails[kind]

  useEffect(() => {
    let active = true

    const request =
      kind === "featured" ? getFeaturedProducts() : getSpecialOfferProducts()
    void request
      .then((products) => {
        if (active) {
          setResult({
            attempt: retryCount,
            state: { status: "ready", products },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            attempt: retryCount,
            state: {
              status: "error",
              message:
                error instanceof Error
                  ? error.message
                  : "We couldn't load products. Please try again.",
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [kind, retryCount])

  return (
    <section
      className="gb-section"
      aria-labelledby={`${kind}-products-title`}
      aria-busy={state.status === "loading"}
    >
      <div className="gb-container">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="gb-eyebrow">{details.eyebrow}</p>
            <h2
              id={`${kind}-products-title`}
              className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
            >
              {details.title}
            </h2>
            <p className="mt-3 text-muted-foreground">{details.description}</p>
          </div>
          <Button
            render={<Link href="/shop" />}
            nativeButton={false}
            variant="outline"
          >
            {details.viewAllLabel}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>

        {state.status === "loading" && (
          <div
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
            role="status"
          >
            <span className="sr-only">
              Loading {details.title.toLowerCase()}
            </span>
            {Array.from({ length: 4 }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <Alert
            variant="destructive"
            className="items-center sm:grid-cols-[auto_1fr_auto]"
          >
            <PackageOpen aria-hidden="true" />
            <div>
              <AlertTitle>Products could not be loaded</AlertTitle>
              <AlertDescription>{state.message}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Try again
            </Button>
          </Alert>
        )}

        {state.status === "ready" && state.products.length === 0 && (
          <Empty className="min-h-56 border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PackageOpen aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Nothing to show just yet</EmptyTitle>
              <EmptyDescription>{details.emptyMessage}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {state.status === "ready" && state.products.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {state.products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                session={session}
                sessionPending={sessionPending}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export function ProductCollections() {
  return (
    <>
      <ProductCollection kind="featured" />
      <ProductCollection kind="offers" />
    </>
  )
}
