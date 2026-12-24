"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  CircleAlert,
  Minus,
  PackageOpen,
  Plus,
  RefreshCw,
  ShoppingCart,
  Store as StoreIcon,
  Trash2,
  Truck,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
  removeCartItem,
  setCartItemQuantity,
  type CartItem,
  type CartSummary,
} from "@/lib/api/cart"
import { ApiClientError } from "@/lib/api/client"
import { getProductById } from "@/lib/api/products"
import { authClient } from "@/lib/auth-client"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { formatPrice } from "@/lib/format-price"

type CartState =
  | { status: "loading" }
  | { status: "error"; message: string; code?: string }
  | { status: "ready"; cart: CartSummary }

type CartResult = {
  sessionId: string
  retry: number
  state: Exclude<CartState, { status: "loading" }>
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function CartPageSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="space-y-4" role="status" aria-busy="true">
        <span className="sr-only">Loading your cart</span>
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-40 w-full rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  )
}

function CartItemImage({ item }: { item: CartItem }) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <Link
      href={`/shop/${item.productId}`}
      aria-label={`View details for ${item.name}`}
      className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-28"
    >
      {!imageFailed ? (
        /* eslint-disable-next-line @next/next/no-img-element -- Product images use backend-provided dynamic hosts; avoid enabling an unrestricted Next image host pattern. */
        <img
          src={item.imageUrl}
          alt={item.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <PackageOpen aria-hidden="true" className="size-10" strokeWidth={1.3} />
      )}
    </Link>
  )
}

function CartLineItem({
  item,
  storeName,
  isUpdating,
  controlsDisabled,
  onDecrease,
  onIncrease,
  onRemove,
}: {
  item: CartItem
  storeName: string | null | undefined
  isUpdating: boolean
  controlsDisabled: boolean
  onDecrease: () => void
  onIncrease: () => void
  onRemove: () => void
}) {
  const payableUnitPrice =
    item.lineTotal % item.quantity === 0
      ? item.lineTotal / item.quantity
      : item.unitPrice
  const hasDiscount = item.discount > 0 && payableUnitPrice < item.unitPrice
  const storeLabel =
    typeof storeName === "string"
      ? storeName
      : storeName === null
        ? "Store information unavailable"
        : "Loading store…"

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-4 sm:flex-row">
        <CartItemImage item={item} />

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold">
                <Link
                  href={`/shop/${item.productId}`}
                  className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.name}
                </Link>
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <StoreIcon aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">{storeLabel}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                {hasDiscount ? (
                  <>
                    <span className="font-medium">
                      {formatPrice(payableUnitPrice)}
                    </span>
                    <span className="text-muted-foreground line-through">
                      {formatPrice(item.unitPrice)}
                    </span>
                  </>
                ) : (
                  <span className="font-medium">
                    {formatPrice(item.unitPrice)}
                  </span>
                )}
                <span className="text-muted-foreground">/ {item.unit}</span>
              </div>
              {item.discount > 0 && (
                <p className="mt-1 text-xs text-primary">
                  Discount: -{formatPrice(item.discount)}
                </p>
              )}
            </div>

            <div className="text-right">
              <p className="text-base font-semibold">
                {formatPrice(item.lineTotal)}
              </p>
              <p className="text-xs text-muted-foreground">Line total</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex items-center gap-2"
              role="group"
              aria-label={`Quantity for ${item.name}`}
            >
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={`Decrease quantity of ${item.name}`}
                disabled={item.quantity <= 1 || controlsDisabled}
                onClick={onDecrease}
              >
                <Minus aria-hidden="true" />
              </Button>
              <span
                className="min-w-8 text-center text-sm font-medium"
                aria-live="polite"
              >
                {item.quantity}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={`Increase quantity of ${item.name}`}
                disabled={controlsDisabled}
                onClick={onIncrease}
              >
                <Plus aria-hidden="true" />
              </Button>
              {isUpdating && (
                <span className="text-xs text-muted-foreground" role="status">
                  Updating…
                </span>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              disabled={controlsDisabled}
              onClick={onRemove}
            >
              <Trash2 aria-hidden="true" />
              Remove
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function CartPage() {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const sessionId = session?.session.id
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState<CartResult | null>(null)
  const [updatingProductId, setUpdatingProductId] = useState<string | null>(
    null
  )
  const [actionError, setActionError] = useState<string | null>(null)
  const [resolvedStoreNames, setResolvedStoreNames] = useState<
    Record<string, string | null>
  >({})

  const cartState: CartState =
    !sessionId
      ? { status: "loading" }
      : result?.sessionId === sessionId && result.retry === retryCount
        ? result.state
        : { status: "loading" }
  const cart = cartState.status === "ready" ? cartState.cart : null

  useEffect(() => {
    if (sessionPending || session) return

    const callbackURL = getSafeRedirectPath("/cart")
    router.replace(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
  }, [router, session, sessionPending])

  useEffect(() => {
    if (!sessionId) return

    let active = true
    void getCurrentCartSummary()
      .then((cartSummary) => {
        if (!active) return

        setResult({
          sessionId,
          retry: retryCount,
          state: { status: "ready", cart: cartSummary },
        })
        publishCartQuantity(cartSummary.totalQuantity)
      })
      .catch((error: unknown) => {
        if (!active) return

        const code = error instanceof ApiClientError ? error.code : undefined
        const message =
          code === "FORBIDDEN"
            ? "Only customer accounts can use the shopping cart."
            : getErrorMessage(
                error,
                "We couldn't load your cart. Please try again."
              )

        setResult({
          sessionId,
          retry: retryCount,
          state: { status: "error", message, code },
        })
      })

    return () => {
      active = false
    }
  }, [retryCount, sessionId])

  const missingStoreKey =
    cart?.items
      .filter((item) => !item.storeName)
      .map((item) => item.productId)
      .join(",") ?? ""

  useEffect(() => {
    if (!missingStoreKey) return

    let active = true
    const productIds = missingStoreKey.split(",")

    void Promise.all(
      productIds.map(async (productId) => {
        try {
          const product = await getProductById(productId)
          return [productId, product.storeName] as const
        } catch {
          return [productId, null] as const
        }
      })
    ).then((entries) => {
      if (!active) return

      setResolvedStoreNames((current) => {
        const next = { ...current }
        for (const [productId, storeName] of entries) {
          next[productId] = storeName
        }
        return next
      })
    })

    return () => {
      active = false
    }
  }, [missingStoreKey])

  async function mutateCart(
    productId: string,
    runMutation: () => Promise<void>,
    successToast?: { title: string; description: string }
  ) {
    if (!sessionId || updatingProductId) return

    setUpdatingProductId(productId)
    setActionError(null)
    let mutationFailed = false

    try {
      await runMutation()
      if (successToast) {
        toast.add({
          title: successToast.title,
          description: successToast.description,
          type: "success",
        })
      }
    } catch (error) {
      mutationFailed = true
      const message = getErrorMessage(
        error,
        "We couldn't update your cart. Please try again."
      )
      setActionError(message)
      toast.add({
        title: "Cart could not be updated",
        description: message,
        type: "error",
        priority: "high",
      })
    } finally {
      try {
        const refreshedCart = await getCurrentCartSummary()
        setResult({
          sessionId,
          retry: retryCount,
          state: { status: "ready", cart: refreshedCart },
        })
        publishCartQuantity(refreshedCart.totalQuantity)
      } catch (refreshError) {
        if (!mutationFailed) {
          setActionError(
            getErrorMessage(
              refreshError,
              "Your cart changed, but the latest totals could not be loaded. Please refresh your cart."
            )
          )
        }
      }
      setUpdatingProductId(null)
    }
  }

  function handleRefreshCart() {
    setActionError(null)
    setRetryCount((count) => count + 1)
  }

  const isCartBusy = updatingProductId !== null

  return (
    <main className="gb-container flex-1 py-8 sm:py-12">
      <header className="mb-8">
        <p className="gb-eyebrow">Your basket</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Shopping cart
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Review your groceries, update quantities, and confirm current prices
          before continuing to checkout.
        </p>
      </header>

      {sessionPending || !session ? (
        sessionPending ? (
          <CartPageSkeleton />
        ) : (
          <div role="status" className="space-y-3">
            <span className="sr-only">Redirecting to sign in</span>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        )
      ) : (
        <>
          {cartState.status === "loading" && <CartPageSkeleton />}

          {cartState.status === "error" && (
            <Alert
              variant="destructive"
              className="items-center sm:grid-cols-[auto_1fr_auto]"
            >
              <CircleAlert aria-hidden="true" />
              <div>
                <AlertTitle>Cart could not be loaded</AlertTitle>
                <AlertDescription>{cartState.message}</AlertDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRefreshCart}
                >
                  <RefreshCw aria-hidden="true" />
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

          {cartState.status === "ready" && cart && (
            <>
              {cart.items.length === 0 ? (
                <Empty className="min-h-72 border border-dashed">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <ShoppingCart aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>Your cart is empty</EmptyTitle>
                    <EmptyDescription>
                      Browse the marketplace and add fresh groceries to your
                      basket.
                    </EmptyDescription>
                  </EmptyHeader>
                  <Button
                    render={<Link href="/shop" />}
                    nativeButton={false}
                  >
                    Browse the shop
                  </Button>
                </Empty>
              ) : (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                  <section aria-label="Cart items" className="space-y-4">
                    {actionError && (
                      <Alert
                        variant="destructive"
                        role="alert"
                        className="items-center sm:grid-cols-[auto_1fr_auto]"
                      >
                        <CircleAlert aria-hidden="true" />
                        <div>
                          <AlertTitle>Cart could not be updated</AlertTitle>
                          <AlertDescription>{actionError}</AlertDescription>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isCartBusy}
                          onClick={handleRefreshCart}
                        >
                          <RefreshCw aria-hidden="true" />
                          Refresh cart
                        </Button>
                      </Alert>
                    )}

                    {cart.items.map((item) => (
                      <CartLineItem
                        key={item.productId}
                        item={item}
                        storeName={
                          item.storeName ??
                          resolvedStoreNames[item.productId]
                        }
                        isUpdating={updatingProductId === item.productId}
                        controlsDisabled={isCartBusy}
                        onDecrease={() =>
                          void mutateCart(item.productId, () =>
                            setCartItemQuantity(
                              item.productId,
                              item.quantity - 1
                            )
                          )
                        }
                        onIncrease={() =>
                          void mutateCart(item.productId, () =>
                            setCartItemQuantity(
                              item.productId,
                              item.quantity + 1
                            )
                          )
                        }
                        onRemove={() =>
                          void mutateCart(
                            item.productId,
                            () => removeCartItem(item.productId),
                            {
                              title: "Removed from cart",
                              description: `${item.name} was removed from your cart.`,
                            }
                          )
                        }
                      />
                    ))}
                  </section>

                  <aside aria-label="Order summary" className="lg:sticky lg:top-24">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">
                          Order summary
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-5">
                        <dl className="space-y-3 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground">
                              Items ({cart.totalQuantity})
                            </dt>
                            <dd className="font-medium">
                              {formatPrice(cart.totals.subtotal)}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-muted-foreground">Discount</dt>
                            <dd className="font-medium">
                              {cart.totals.discount > 0
                                ? `-${formatPrice(cart.totals.discount)}`
                                : formatPrice(0)}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-base font-semibold">
                            <dt>Total</dt>
                            <dd>{formatPrice(cart.totals.total)}</dd>
                          </div>
                        </dl>

                        <p className="flex items-start gap-2 text-xs text-muted-foreground">
                          <Truck
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0"
                          />
                          Delivery fee is calculated during checkout.
                        </p>

                        <div className="space-y-2">
                          <Button
                            render={<Link href="/checkout" />}
                            nativeButton={false}
                            size="lg"
                            className="w-full"
                          >
                            Proceed to Checkout
                          </Button>
                          <Button
                            render={<Link href="/shop" />}
                            nativeButton={false}
                            variant="outline"
                            className="w-full"
                          >
                            Continue shopping
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </aside>
                </div>
              )}
            </>
          )}
        </>
      )}
    </main>
  )
}
