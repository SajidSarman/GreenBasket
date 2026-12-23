"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  ArrowRight,
  BadgePercent,
  PackageOpen,
  ShoppingBasket,
  Store,
  Tag,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import {
  getCurrentCartSummary,
  publishCartQuantity,
  setCartItemQuantity,
} from "@/lib/api/cart"
import {
  getFeaturedProducts,
  getSpecialOfferProducts,
  type Product,
} from "@/lib/api/products"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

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

function ProductSkeleton() {
  return (
    <Card aria-hidden="true" className="h-full">
      <Skeleton className="mx-5 mt-5 aspect-[4/3] rounded-xl" />
      <CardHeader>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-6 w-3/4" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-5 w-28" />
      </CardContent>
      <CardFooter>
        <Skeleton className="h-10 w-full" />
      </CardFooter>
    </Card>
  )
}

function ProductCard({
  product,
  session,
  sessionPending,
}: {
  product: Product
  session: { user: { id: string } } | null
  sessionPending: boolean
}) {
  const router = useRouter()
  const [isAdding, setIsAdding] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const isAvailable = product.stock > 0
  const hasDiscount = product.discountPrice !== undefined

  async function handleAddToCart() {
    if (sessionPending) return
    if (!session) {
      router.push(`/login?callbackURL=${encodeURIComponent("/")}`)
      return
    }

    setIsAdding(true)
    try {
      const cart = await getCurrentCartSummary()
      const currentQuantity =
        cart.items.find((item) => item.productId === product.id)?.quantity ?? 0
      const nextQuantity = currentQuantity + 1

      if (nextQuantity > product.stock) {
        toast.add({
          title: "Stock limit reached",
          description: `Only ${product.stock} ${product.unit} available.`,
          type: "error",
          priority: "high",
        })
        return
      }

      await setCartItemQuantity(product.id, nextQuantity)
      publishCartQuantity(cart.totalQuantity + 1)
      toast.add({
        title: "Added to your cart",
        description: `${product.name} is in your cart.`,
        type: "success",
      })
    } catch (error) {
      toast.add({
        title: "Could not add this product",
        description:
          error instanceof Error
            ? error.message
            : "Please try again in a moment.",
        type: "error",
        priority: "high",
      })
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <Card className="h-full transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none">
      <div className="mx-5 mt-5 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-muted text-primary">
        {!imageFailed ? (
          /* eslint-disable-next-line @next/next/no-img-element -- Product images use backend-provided dynamic hosts; avoid enabling an unrestricted Next image host pattern. */
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="size-full object-cover"
          />
        ) : (
          <span aria-hidden="true">
            {hasDiscount ? (
              <BadgePercent className="size-14" strokeWidth={1.3} />
            ) : (
              <PackageOpen className="size-14" strokeWidth={1.3} />
            )}
          </span>
        )}
      </div>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={isAvailable ? "secondary" : "outline"}>
            {isAvailable ? "In stock" : "Out of stock"}
          </Badge>
          {hasDiscount && (
            <Badge variant="destructive">
              <Tag aria-hidden="true" />
              Offer
            </Badge>
          )}
        </div>
        <CardTitle className="line-clamp-2 min-h-12 text-lg font-semibold">
          {product.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
          {product.description}
        </p>
        <div className="space-y-1 text-sm">
          <p className="flex items-center gap-2 text-foreground">
            <Tag aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>{product.categoryName}</span>
          </p>
          <p className="flex items-center gap-2 text-muted-foreground">
            <Store aria-hidden="true" className="size-4" />
            <span className="truncate">{product.storeName}</span>
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 pt-2">
          <span className="text-lg font-semibold">
            {formatPrice(product.discountPrice ?? product.price)}
          </span>
          {hasDiscount && (
            <span className="text-sm text-muted-foreground line-through">
              {formatPrice(product.price)}
            </span>
          )}
          <span className="text-sm text-muted-foreground">
            / {product.unit}
          </span>
        </div>
      </CardContent>
      <CardFooter className="pt-0">
        <Button
          type="button"
          className="w-full"
          disabled={!isAvailable || isAdding || sessionPending}
          onClick={() => void handleAddToCart()}
        >
          <ShoppingBasket aria-hidden="true" />
          {!isAvailable ? "Out of stock" : isAdding ? "Adding…" : "Add to cart"}
        </Button>
      </CardFooter>
    </Card>
  )
}

function ProductCollection({ kind }: { kind: CollectionKind }) {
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
              <ProductSkeleton key={index} />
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
