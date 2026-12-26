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
import { getShopProducts, type Product } from "@/lib/api/products"
import { authClient } from "@/lib/auth-client"

type CollectionState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; products: Product[] }

const PAGE_SIZE = 12

export function AllProducts() {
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

  useEffect(() => {
    let active = true

    void getShopProducts({ q: "", page: 1, limit: PAGE_SIZE })
      .then(({ products }) => {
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
  }, [retryCount])

  return (
    <section
      className="gb-section"
      aria-labelledby="all-products-title"
      aria-busy={state.status === "loading"}
    >
      <div className="gb-container">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="gb-eyebrow">All products</p>
            <h2 id="all-products-title" className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              All products
            </h2>
            <p className="mt-3 text-muted-foreground">
              Browse the full catalogue from participating stores.
            </p>
          </div>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            View all
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>

        {state.status === "loading" && (
          <div
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            role="status"
          >
            <span className="sr-only">Loading all products</span>
            {Array.from({ length: PAGE_SIZE }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <Alert variant="destructive" className="items-center">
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
              <EmptyTitle>No products found</EmptyTitle>
              <EmptyDescription>
                There are no products available right now. Check back soon.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {state.status === "ready" && state.products.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
