"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  BadgePercent,
  MapPin,
  PackageOpen,
  Phone,
  ShoppingBasket,
  Store as StoreIcon,
  Tag,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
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
import { ApiClientError } from "@/lib/api/client"
import { getProductById, type Product } from "@/lib/api/products"
import { getStoreById, type Store } from "@/lib/api/stores"
import { authClient } from "@/lib/auth-client"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { formatPrice } from "@/lib/format-price"

type ProductState =
  | { status: "loading" }
  | { status: "not_found" }
  | { status: "error"; message: string }
  | { status: "ready"; product: Product }

type StoreState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; store: Store }

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function ProductDetailsSkeleton() {
  return (
    <div
      className="grid gap-8 lg:grid-cols-2"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading product details</span>
      <Skeleton className="aspect-square w-full rounded-2xl" />
      <div className="space-y-4">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-11 w-3/4" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    </div>
  )
}

function ProductDetailsImage({ product }: { product: Product }) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-border bg-muted text-primary">
      {!imageFailed ? (
        /* eslint-disable-next-line @next/next/no-img-element -- Product images use backend-provided dynamic hosts; avoid enabling an unrestricted Next image host pattern. */
        <img
          src={product.imageUrl}
          alt={product.name}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">
          <BadgePercent className="size-20" strokeWidth={1.2} />
        </span>
      )}
    </div>
  )
}

function ProductStoreCard({
  product,
  storeState,
  onRetry,
}: {
  product: Product
  storeState: StoreState
  onRetry: () => void
}) {
  return (
    <section className="mt-10" aria-labelledby="store-information-title">
      <Card>
        <CardHeader>
          <CardTitle
            id="store-information-title"
            className="flex items-center gap-2 text-xl"
          >
            <StoreIcon aria-hidden="true" className="size-5 text-primary" />
            Store information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="font-medium">{product.storeName}</p>

          {storeState.status === "loading" && (
            <div className="space-y-3" role="status">
              <span className="sr-only">Loading store information</span>
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          )}

          {storeState.status === "error" && (
            <Alert
              variant="destructive"
              className="items-center sm:grid-cols-[auto_1fr_auto]"
            >
              <StoreIcon aria-hidden="true" />
              <div>
                <AlertTitle>Store details could not be loaded</AlertTitle>
                <AlertDescription>{storeState.message}</AlertDescription>
              </div>
              <Button type="button" variant="outline" onClick={onRetry}>
                Try again
              </Button>
            </Alert>
          )}

          {storeState.status === "ready" && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold">{storeState.store.name}</h3>
                <p className="mt-1 text-muted-foreground">
                  {storeState.store.description ||
                    "This store has not added a description yet."}
                </p>
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <MapPin aria-hidden="true" className="size-4" />
                    Address
                  </dt>
                  <dd className="mt-1">
                    {storeState.store.address ?? "Address not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Phone aria-hidden="true" className="size-4" />
                    Contact
                  </dt>
                  <dd className="mt-1">
                    {storeState.store.contact ?? "Contact not provided"}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

export function ProductDetails({ productId }: { productId: string }) {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const isValidProductId = /^[0-9a-fA-F]{24}$/.test(productId)
  const [productRetry, setProductRetry] = useState(0)
  const [productResult, setProductResult] = useState<{
    productId: string
    retry: number
    state: Exclude<ProductState, { status: "loading" }>
  } | null>(null)
  const productState: ProductState = !isValidProductId
    ? { status: "not_found" }
    : productResult?.productId === productId &&
        productResult.retry === productRetry
      ? productResult.state
      : { status: "loading" }

  const product =
    productState.status === "ready" ? productState.product : null
  const storeId = product?.storeId ?? null
  const [storeRetry, setStoreRetry] = useState(0)
  const [storeResult, setStoreResult] = useState<{
    storeId: string
    retry: number
    state: Exclude<StoreState, { status: "loading" }>
  } | null>(null)
  const storeState: StoreState =
    !storeId
      ? { status: "loading" }
      : storeResult?.storeId === storeId && storeResult.retry === storeRetry
        ? storeResult.state
        : { status: "loading" }

  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

  useEffect(() => {
    if (!isValidProductId) return

    let active = true
    void getProductById(productId)
      .then((loadedProduct) => {
        if (active) {
          setProductResult({
            productId,
            retry: productRetry,
            state: { status: "ready", product: loadedProduct },
          })
        }
      })
      .catch((error: unknown) => {
        if (!active) return

        if (
          error instanceof ApiClientError &&
          (error.status === 404 || error.code === "NOT_FOUND")
        ) {
          setProductResult({
            productId,
            retry: productRetry,
            state: { status: "not_found" },
          })
          return
        }

        setProductResult({
          productId,
          retry: productRetry,
          state: {
            status: "error",
            message: getErrorMessage(
              error,
              "We couldn't load this product. Please try again."
            ),
          },
        })
      })

    return () => {
      active = false
    }
  }, [isValidProductId, productId, productRetry])

  useEffect(() => {
    if (!storeId) return

    let active = true
    void getStoreById(storeId)
      .then((loadedStore) => {
        if (active) {
          setStoreResult({
            storeId,
            retry: storeRetry,
            state: { status: "ready", store: loadedStore },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setStoreResult({
            storeId,
            retry: storeRetry,
            state: {
              status: "error",
              message: getErrorMessage(
                error,
                "We couldn't load this store's information. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [storeId, storeRetry])

  useEffect(() => {
    if (sessionPending || session) return

    const callbackURL = getSafeRedirectPath(`/shop/${productId}`)
    router.replace(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
  }, [productId, router, session, sessionPending])

  async function handleAddToCart() {
    if (!product || isAdding || sessionPending) return

    if (!session) {
      const callbackURL = getSafeRedirectPath(`/shop/${product.id}`)
      router.push(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
      return
    }

    setIsAdding(true)
    setAddError(null)

    try {
      const cart = await getCurrentCartSummary()
      const currentQuantity =
        cart.items.find((item) => item.productId === product.id)?.quantity ?? 0
      const nextQuantity = currentQuantity + 1

      if (product.stock <= 0) {
        throw new Error("This product is out of stock.")
      }
      if (nextQuantity > product.stock) {
        throw new Error(
          `Only ${product.stock} ${product.unit} available in stock.`
        )
      }

      await setCartItemQuantity(product.id, nextQuantity)
      const updatedCart = await getCurrentCartSummary()
      publishCartQuantity(updatedCart.totalQuantity)
      toast.add({
        title: "Added to your cart",
        description: `${product.name} is in your cart.`,
        type: "success",
      })
    } catch (error) {
      const message = getErrorMessage(
        error,
        "Could not add this product. Please try again."
      )
      setAddError(message)
      toast.add({
        title: "Could not add this product",
        description: message,
        type: "error",
        priority: "high",
      })
    } finally {
      setIsAdding(false)
    }
  }

  if (sessionPending || !session) {
    return (
      <main className="gb-container flex-1 py-8 sm:py-12">
        {sessionPending ? (
          <ProductDetailsSkeleton />
        ) : (
          <div role="status" className="space-y-3">
            <span className="sr-only">Redirecting to sign in</span>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        )}
      </main>
    )
  }

  return (
    <main className="gb-container flex-1 py-8 sm:py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        <Link
          href="/"
          className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href="/shop"
          className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Shop
        </Link>
        <span aria-hidden="true">/</span>
        <span
          aria-current="page"
          className="truncate font-medium text-foreground"
        >
          {productState.status === "ready"
            ? productState.product.name
            : "Product details"}
        </span>
      </nav>

      {productState.status === "loading" && <ProductDetailsSkeleton />}

      {productState.status === "not_found" && (
        <Empty className="min-h-64 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageOpen aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Product not found</EmptyTitle>
            <EmptyDescription>
              This product may be unavailable or no longer listed.
            </EmptyDescription>
          </EmptyHeader>
          <Button
            render={<Link href="/shop" />}
            nativeButton={false}
            variant="outline"
          >
            Back to shop
          </Button>
        </Empty>
      )}

      {productState.status === "error" && (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <PackageOpen aria-hidden="true" />
          <div>
            <AlertTitle>Product could not be loaded</AlertTitle>
            <AlertDescription>{productState.message}</AlertDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProductRetry((count) => count + 1)}
            >
              Try again
            </Button>
            <Button
              render={<Link href="/shop" />}
              nativeButton={false}
              variant="outline"
            >
              Back to shop
            </Button>
          </div>
        </Alert>
      )}

      {productState.status === "ready" && product && (
        <>
          <div className="grid gap-8 lg:grid-cols-2">
            <ProductDetailsImage product={product} />

            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                <Badge variant={product.stock > 0 ? "secondary" : "outline"}>
                  {product.stock > 0 ? "In stock" : "Out of stock"}
                </Badge>
                {product.discountPrice !== undefined && (
                  <Badge variant="destructive">
                    <Tag aria-hidden="true" />
                    Offer
                  </Badge>
                )}
                <Badge variant="outline">{product.categoryName}</Badge>
              </div>

              <div>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  {product.name}
                </h1>
                <p className="mt-3 leading-7 text-muted-foreground">
                  {product.description}
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-3xl font-semibold">
                    {formatPrice(product.discountPrice ?? product.price)}
                  </span>
                  {product.discountPrice !== undefined && (
                    <span className="text-lg text-muted-foreground line-through">
                      {formatPrice(product.price)}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    / {product.unit}
                  </span>
                </div>

                {product.discountPrice !== undefined && (
                  <p className="mt-2 text-sm text-primary">
                    You save{" "}
                    {formatPrice(product.price - product.discountPrice)} per{" "}
                    {product.unit}.
                  </p>
                )}

                <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Category</dt>
                    <dd className="mt-1 font-medium">{product.categoryName}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Unit</dt>
                    <dd className="mt-1 font-medium">{product.unit}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Availability</dt>
                    <dd className="mt-1 font-medium">
                      {product.stock > 0
                        ? `${product.stock} ${product.unit} in stock`
                        : "Out of stock"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Store</dt>
                    <dd className="mt-1 font-medium">{product.storeName}</dd>
                  </div>
                </dl>

                <div className="mt-6 space-y-3">
                  <Button
                    type="button"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={
                      product.stock <= 0 || isAdding || sessionPending
                    }
                    onClick={() => void handleAddToCart()}
                  >
                    <ShoppingBasket aria-hidden="true" />
                    {product.stock <= 0
                      ? "Out of stock"
                      : isAdding
                        ? "Adding…"
                        : sessionPending
                          ? "Checking account…"
                          : "Add to cart"}
                  </Button>

                  {!session && !sessionPending && (
                    <p className="text-sm text-muted-foreground">
                      You will be asked to sign in and returned to this product.
                    </p>
                  )}

                  {addError && (
                    <Alert variant="destructive" role="alert">
                      <AlertDescription>{addError}</AlertDescription>
                    </Alert>
                  )}
                </div>
              </div>
            </div>
          </div>

          <ProductStoreCard
            product={product}
            storeState={storeState}
            onRetry={() => setStoreRetry((count) => count + 1)}
          />
        </>
      )}
    </main>
  )
}
