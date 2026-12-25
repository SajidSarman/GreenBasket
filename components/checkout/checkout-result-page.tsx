"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  CircleAlert,
  CircleCheck,
  CreditCard,
  RefreshCw,
  ShoppingCart,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { ApiClientError } from "@/lib/api/client"
import { getOrderById, type Order } from "@/lib/api/orders"
import { createStripeCheckoutSession } from "@/lib/api/payments"
import { authClient } from "@/lib/auth-client"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import {
  getPendingStripeOrder,
  savePendingStripeOrder,
} from "@/lib/checkout-pending"
import { OrderSummaryCard } from "@/components/checkout/order-summary-card"

export type CheckoutResultVariant = "success" | "cancel" | "fail"

type CheckoutResultPageProps = {
  variant: CheckoutResultVariant
  paymentSessionId?: string | null
  orderId?: string | null
}

type LookupState =
  | { status: "loading" }
  | { status: "unavailable"; title: string; message: string }
  | { status: "error"; message: string }
  | { status: "ready"; order: Order }

type LookupResult = {
  authSessionId: string
  retry: number
  variant: CheckoutResultVariant
  paymentSessionId: string | null
  orderId: string | null
  state: LookupState
}

const headerCopy: Record<
  CheckoutResultVariant,
  { eyebrow: string; title: string; description: string }
> = {
  success: {
    eyebrow: "Order confirmation",
    title: "Payment confirmation",
    description:
      "Your payment status is reported by the GreenBasket server. The redirect from Stripe does not mark an order as paid.",
  },
  cancel: {
    eyebrow: "Checkout cancelled",
    title: "Payment cancelled",
    description:
      "Your order is saved. Review its server-reported status below and retry payment without creating another order.",
  },
  fail: {
    eyebrow: "Payment issue",
    title: "Payment could not be completed",
    description:
      "Review the server-reported status of your pending order and retry payment securely with Stripe if it is still unpaid.",
  },
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function ResultSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading order status</span>
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  )
}

async function resolveCheckoutLookup(
  variant: CheckoutResultVariant,
  paymentSessionId: string | null,
  orderId: string | null
): Promise<LookupState> {
  async function loadOrder(targetOrderId: string): Promise<LookupState> {
    try {
      const order = await getOrderById(targetOrderId)
      return { status: "ready", order }
    } catch (error) {
      const code = error instanceof ApiClientError ? error.code : undefined
      const message =
        code === "FORBIDDEN"
          ? "Only the customer who placed this order can view its status."
          : getErrorMessage(
              error,
              "We couldn't load this order's status. Please try again."
            )

      return { status: "error", message }
    }
  }

  if (variant === "success") {
    if (!paymentSessionId) {
      return {
        status: "unavailable",
        title: "Payment session missing",
        message:
          "This page needs a Stripe payment session reference. Return to your cart or shop to start checkout again.",
      }
    }

    const pendingOrder = getPendingStripeOrder()
    if (!pendingOrder) {
      return {
        status: "unavailable",
        title: "Order reference unavailable",
        message:
          "We couldn't match this payment session to a pending order in this browser. If you completed a payment, check your order status from your account or contact support.",
      }
    }

    if (
      pendingOrder.checkoutSessionId &&
      pendingOrder.checkoutSessionId !== paymentSessionId
    ) {
      return {
        status: "unavailable",
        title: "Payment session mismatch",
        message:
          "This payment session does not match the pending order saved in this browser. Return to your cart or shop and try again.",
      }
    }

    return loadOrder(pendingOrder.orderId)
  }

  if (variant === "cancel") {
    const targetOrderId =
      orderId?.trim() || getPendingStripeOrder()?.orderId || null
    if (!targetOrderId) {
      return {
        status: "unavailable",
        title: "Order reference missing",
        message:
          "This page needs an order reference to show its status. Return to your cart or shop to start checkout again.",
      }
    }

    return loadOrder(targetOrderId)
  }

  const pendingOrder = getPendingStripeOrder()
  if (!pendingOrder) {
    return {
      status: "unavailable",
      title: "No pending payment found",
      message:
        "There is no pending Stripe payment saved in this browser. Your cart is still available if you want to try checkout again.",
    }
  }

  return loadOrder(pendingOrder.orderId)
}

function getReadyMessage(variant: CheckoutResultVariant, order: Order) {
  if (variant === "success") {
    if (order.paymentStatus === "paid") {
      return {
        destructive: false,
        title: "Payment confirmed",
        description: `The server reports order ${order.orderNumber} as paid.`,
      }
    }
    if (order.status === "cancelled") {
      return {
        destructive: true,
        title: "Order cancelled",
        description:
          "This order was cancelled, so payment was not completed.",
      }
    }
    return {
      destructive: false,
      title: "Payment not confirmed yet",
      description:
        "The server still reports this order as unpaid. If you just completed payment, confirmation can take a moment. Refresh the status to check again.",
    }
  }

  if (variant === "cancel") {
    if (order.status === "cancelled") {
      return {
        destructive: true,
        title: "Order cancelled",
        description:
          "This order is cancelled. Any reserved stock has been released by the server.",
      }
    }
    if (order.paymentStatus === "paid") {
      return {
        destructive: false,
        title: "Payment already confirmed",
        description: `The server reports order ${order.orderNumber} as paid.`,
      }
    }
    return {
      destructive: false,
      title: "Payment not completed",
      description:
        "Stripe Checkout was cancelled. The server still reports this order as unpaid. You can retry payment for the same order without creating another order.",
    }
  }

  if (order.paymentStatus === "paid") {
    return {
      destructive: false,
      title: "Payment already confirmed",
      description: `The server reports order ${order.orderNumber} as paid.`,
    }
  }
  if (order.status === "cancelled") {
    return {
      destructive: true,
      title: "Order cancelled",
      description: "This order is cancelled and cannot be paid.",
    }
  }
  return {
    destructive: true,
    title: "Payment could not be completed",
    description:
      "The server reports this order as unpaid. Your order is saved; retry payment without creating another order.",
  }
}

export function CheckoutResultPage({
  variant,
  paymentSessionId = null,
  orderId = null,
}: CheckoutResultPageProps) {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const [isRetrying, setIsRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)

  const header = headerCopy[variant]
  const lookupState: LookupState =
    authSessionId &&
    lookupResult?.authSessionId === authSessionId &&
    lookupResult.retry === retryCount &&
    lookupResult.variant === variant &&
    lookupResult.paymentSessionId === paymentSessionId &&
    lookupResult.orderId === orderId
      ? lookupResult.state
      : { status: "loading" }

  useEffect(() => {
    if (sessionPending || session) return

    const query =
      variant === "success" && paymentSessionId
        ? `?session_id=${encodeURIComponent(paymentSessionId)}`
        : variant === "cancel" && orderId
          ? `?orderId=${encodeURIComponent(orderId)}`
          : ""
    const callbackURL = getSafeRedirectPath(`/checkout/${variant}${query}`)
    router.replace(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
  }, [orderId, paymentSessionId, router, session, sessionPending, variant])

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void resolveCheckoutLookup(variant, paymentSessionId, orderId).then(
      (state) => {
        if (!active) return

        setLookupResult({
          authSessionId,
          retry: retryCount,
          variant,
          paymentSessionId,
          orderId,
          state,
        })
      }
    )

    return () => {
      active = false
    }
  }, [authSessionId, orderId, paymentSessionId, retryCount, variant])

  function handleRefreshStatus() {
    setRetryError(null)
    setRetryCount((count) => count + 1)
  }

  async function handleRetryPayment(order: Order) {
    if (isRetrying) return

    setIsRetrying(true)
    setRetryError(null)
    savePendingStripeOrder({ orderId: order.id })

    try {
      const stripeSession = await createStripeCheckoutSession(order.id)
      savePendingStripeOrder({
        orderId: stripeSession.orderId,
        checkoutSessionId: stripeSession.providerReference,
      })
      window.location.assign(stripeSession.checkoutUrl)
    } catch (error) {
      setRetryError(
        getErrorMessage(
          error,
          "We couldn't start Stripe Checkout. Your order is saved; please try again."
        )
      )
      setIsRetrying(false)
    }
  }

  const order = lookupState.status === "ready" ? lookupState.order : null
  const canRetryPayment =
    order !== null &&
    order.paymentMethod === "stripe" &&
    order.paymentStatus === "unpaid" &&
    order.status !== "cancelled" &&
    order.status !== "delivered"
  const readyMessage = order ? getReadyMessage(variant, order) : null

  return (
    <main className="gb-container flex-1 py-8 sm:py-12">
      <header className="mb-8">
        <p className="gb-eyebrow">{header.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {header.title}
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {header.description}
        </p>
      </header>

      {sessionPending || !session ? (
        sessionPending ? (
          <ResultSkeleton />
        ) : (
          <div role="status" className="space-y-3">
            <span className="sr-only">Redirecting to sign in</span>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        )
      ) : lookupState.status === "loading" ? (
        <ResultSkeleton />
      ) : lookupState.status === "unavailable" ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CircleAlert aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{lookupState.title}</EmptyTitle>
            <EmptyDescription>{lookupState.message}</EmptyDescription>
          </EmptyHeader>
          <div className="flex flex-wrap justify-center gap-2">
            <Button render={<Link href="/shop" />} nativeButton={false}>
              Continue shopping
            </Button>
            <Button
              render={<Link href="/cart" />}
              nativeButton={false}
              variant="outline"
            >
              View cart
            </Button>
          </div>
        </Empty>
      ) : lookupState.status === "error" ? (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Order status could not be loaded</AlertTitle>
            <AlertDescription>{lookupState.message}</AlertDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshStatus}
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
      ) : order && readyMessage ? (
        <div className="space-y-4">
          {retryError && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>Stripe Checkout could not be started</AlertTitle>
              <AlertDescription>{retryError}</AlertDescription>
            </Alert>
          )}

          <Alert variant={readyMessage.destructive ? "destructive" : "default"}>
            {readyMessage.destructive ? (
              <CircleAlert aria-hidden="true" />
            ) : order.paymentStatus === "paid" ? (
              <CircleCheck aria-hidden="true" />
            ) : (
              <CircleAlert aria-hidden="true" />
            )}
            <AlertTitle>{readyMessage.title}</AlertTitle>
            <AlertDescription>{readyMessage.description}</AlertDescription>
          </Alert>

          <OrderSummaryCard
            order={order}
            actions={
              <div className="flex flex-wrap gap-2">
                {canRetryPayment && (
                  <Button
                    type="button"
                    disabled={isRetrying}
                    onClick={() => void handleRetryPayment(order)}
                  >
                    {isRetrying ? (
                      <>
                        <Spinner aria-hidden="true" />
                        Opening Stripe Checkout…
                      </>
                    ) : (
                      <>
                        <CreditCard aria-hidden="true" />
                        Retry payment
                      </>
                    )}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={isRetrying}
                  onClick={handleRefreshStatus}
                >
                  <RefreshCw aria-hidden="true" />
                  Refresh status
                </Button>
                <Button
                  render={<Link href="/shop" />}
                  nativeButton={false}
                  variant="outline"
                >
                  <ShoppingCart aria-hidden="true" />
                  Continue shopping
                </Button>
              </div>
            }
          />
        </div>
      ) : null}
    </main>
  )
}
