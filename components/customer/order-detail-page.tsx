"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  PackageOpen,
  RefreshCw,
  XCircle,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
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
import { OrderSummaryCard } from "@/components/checkout/order-summary-card"
import { ApiClientError } from "@/lib/api/client"
import {
  canCustomerCancelOrder,
  cancelOrder,
  getOrderById,
  type Order,
} from "@/lib/api/orders"
import { authClient } from "@/lib/auth-client"

type OrderDetailState =
  | { status: "loading" }
  | { status: "unavailable"; title: string; message: string }
  | { status: "error"; message: string }
  | { status: "ready"; order: Order }

type OrderDetailResult = {
  sessionId: string
  orderId: string
  retry: number
  state: Exclude<OrderDetailState, { status: "loading" }>
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function OrderDetailSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading order details</span>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  )
}

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState<OrderDetailResult | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [cancelMessage, setCancelMessage] = useState<string | null>(null)

  const state: OrderDetailState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.orderId === orderId &&
          result.retry === retryCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getOrderById(orderId)
      .then((order) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            orderId,
            retry: retryCount,
            state: { status: "ready", order },
          })
        }
      })
      .catch((error: unknown) => {
        if (!active) return

        if (error instanceof ApiClientError) {
          if (error.status === 404 || error.code === "NOT_FOUND") {
            setResult({
              sessionId: authSessionId,
              orderId,
              retry: retryCount,
              state: {
                status: "unavailable",
                title: "Order not found",
                message:
                  "This order doesn't exist or isn't available to your account.",
              },
            })
            return
          }

          if (error.code === "FORBIDDEN" || error.status === 403) {
            setResult({
              sessionId: authSessionId,
              orderId,
              retry: retryCount,
              state: {
                status: "unavailable",
                title: "Order unavailable",
                message:
                  "Only the customer who placed this order can view its details.",
              },
            })
            return
          }
        }

        setResult({
          sessionId: authSessionId,
          orderId,
          retry: retryCount,
          state: {
            status: "error",
            message: getErrorMessage(
              error,
              "We couldn't load this order. Please try again."
            ),
          },
        })
      })

    return () => {
      active = false
    }
  }, [authSessionId, orderId, retryCount])

  function setReadyOrder(order: Order) {
    if (!authSessionId) return
    setResult({
      sessionId: authSessionId,
      orderId,
      retry: retryCount,
      state: { status: "ready", order },
    })
  }

  async function handleConfirmCancel(order: Order) {
    if (isCancelling) return

    setIsCancelling(true)
    setCancelError(null)
    setCancelMessage(null)

    try {
      const updatedOrder = await cancelOrder(order.id)
      setReadyOrder(updatedOrder)
      setConfirmOpen(false)
      setCancelMessage(
        `Order ${updatedOrder.orderNumber} was cancelled and its reserved stock was released.`
      )
    } catch (error) {
      setConfirmOpen(false)

      if (error instanceof ApiClientError) {
        if (error.code === "ORDER_ALREADY_PAID") {
          setCancelError(
            "This order is already paid, so it can no longer be cancelled. Refreshing the order status."
          )
          setRetryCount((count) => count + 1)
        } else if (error.code === "PAYMENT_SESSION_EXPIRATION_FAILED") {
          setCancelError(
            "We couldn't confirm expiration of the Stripe Checkout Session right now. Your order is unchanged and no stock was released. Please try again."
          )
        } else if (error.code === "FORBIDDEN" || error.status === 403) {
          setCancelError("Only the customer who placed this order can cancel it.")
        } else if (error.code === "NOT_FOUND" || error.status === 404) {
          setCancelError(
            "This order could no longer be found. Refresh the page to check its status."
          )
        } else {
          setCancelError(
            getErrorMessage(
              error,
              "We couldn't cancel this order. Please try again."
            )
          )
        }
      } else {
        setCancelError(
          getErrorMessage(error, "We couldn't cancel this order. Please try again.")
        )
      }
    } finally {
      setIsCancelling(false)
    }
  }

  if (sessionPending || state.status === "loading") {
    return <OrderDetailSkeleton />
  }

  if (state.status === "unavailable") {
    return (
      <div className="space-y-4">
        <Button
          render={<Link href="/customer/orders" />}
          nativeButton={false}
          variant="ghost"
          size="sm"
        >
          <ArrowLeft aria-hidden="true" />
          Back to My orders
        </Button>
        <Empty className="min-h-64 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageOpen aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>{state.title}</EmptyTitle>
            <EmptyDescription>{state.message}</EmptyDescription>
          </EmptyHeader>
          <Button render={<Link href="/customer/orders" />} nativeButton={false}>
            View your orders
          </Button>
        </Empty>
      </div>
    )
  }

  if (state.status === "error") {
    return (
      <div className="space-y-4">
        <Button
          render={<Link href="/customer/orders" />}
          nativeButton={false}
          variant="ghost"
          size="sm"
        >
          <ArrowLeft aria-hidden="true" />
          Back to My orders
        </Button>
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Order could not be loaded</AlertTitle>
            <AlertDescription>{state.message}</AlertDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          </div>
        </Alert>
      </div>
    )
  }

  const order = state.order
  const canCancel = canCustomerCancelOrder(order)
  const cancellationNote =
    order.status !== "cancelled" && !canCancel
      ? order.paymentStatus === "paid"
        ? "This order is paid and cannot be cancelled."
        : "Only unpaid orders with pending status can be cancelled."
      : null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="order-detail-title"
            className="text-xl font-semibold tracking-tight"
          >
            Order details
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review the server-confirmed items, delivery details, and payment
            status for this order.
          </p>
        </div>
        <Button
          render={<Link href="/customer/orders" />}
          nativeButton={false}
          variant="outline"
        >
          <ArrowLeft aria-hidden="true" />
          Back to My orders
        </Button>
      </div>

      {cancelMessage && (
        <Alert>
          <CircleCheck aria-hidden="true" />
          <AlertTitle>Order cancelled</AlertTitle>
          <AlertDescription>{cancelMessage}</AlertDescription>
        </Alert>
      )}

      {cancelError && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>Cancellation not completed</AlertTitle>
          <AlertDescription>{cancelError}</AlertDescription>
        </Alert>
      )}

      <OrderSummaryCard
        order={order}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {canCancel && (
              <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <AlertDialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isCancelling}
                    />
                  }
                >
                  <XCircle aria-hidden="true" />
                  Cancel order
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Cancel order {order.orderNumber}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. Cancelling this unpaid
                      pending order releases its reserved stock. For Stripe
                      orders, the server first expires or confirms expiration
                      of the Checkout Session; if that cannot be confirmed, the
                      order stays unchanged and you can retry.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={isCancelling}>
                      Keep order
                    </AlertDialogCancel>
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={isCancelling}
                      onClick={() => void handleConfirmCancel(order)}
                    >
                      {isCancelling ? (
                        <>
                          <Spinner aria-hidden="true" />
                          Cancelling…
                        </>
                      ) : (
                        <>
                          <XCircle aria-hidden="true" />
                          Confirm cancellation
                        </>
                      )}
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={isCancelling}
              onClick={() => {
                setCancelError(null)
                setRetryCount((count) => count + 1)
              }}
            >
              <RefreshCw aria-hidden="true" />
              Refresh status
            </Button>
            {order.status === "delivered" && (
              <Button render={<Link href="/shop" />} nativeButton={false}>
                Shop again
              </Button>
            )}
          </div>
        }
      />

      {cancellationNote && (
        <p className="text-sm text-muted-foreground">{cancellationNote}</p>
      )}
    </div>
  )
}
