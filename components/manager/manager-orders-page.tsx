"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowRight,
  Ban,
  CircleAlert,
  Clock,
  PackageOpen,
  RefreshCw,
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
} from "@/components/ui/alert-dialog"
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
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/components/ui/toast"
import {
  OrderStatusBadges,
  getOrderStatusLabel,
  getPaymentMethodLabel,
} from "@/components/checkout/order-summary-card"
import {
  ManagerAccessState,
  getManagerErrorInfo,
  type ManagerApiErrorInfo,
} from "@/components/manager/manager-feedback"
import {
  canManagerCancelOrder,
  getManagerOrders,
  getNextManagerOrderStatus,
  updateManagerOrderStatus,
  type ManagerOrderListPage,
} from "@/lib/api/manager"
import type { Order, OrderStatus } from "@/lib/api/orders"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

const PAGE_SIZE = 10

type OrdersState =
  | { status: "loading" }
  | { status: "error"; error: ManagerApiErrorInfo }
  | { status: "ready"; data: ManagerOrderListPage }

type OrdersResult = {
  sessionId: string
  page: number
  retry: number
  refresh: number
  state: Exclude<OrdersState, { status: "loading" }>
}

type OrderActionError = {
  orderId: string
  status: OrderStatus
  message: string
  code?: string
  retryable: boolean
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
})

function formatOrderDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return dateTimeFormatter.format(date)
}

function OrdersSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading store orders</span>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-64 w-full rounded-2xl" />
      ))}
    </div>
  )
}

function getOrderActionError(error: unknown, order: Order): OrderActionError {
  const info = getManagerErrorInfo(
    error,
    "We couldn't update this order. Please try again."
  )

  if (info.code === "INVALID_ORDER_STATUS") {
    return {
      orderId: order.id,
      status: order.status,
      code: info.code,
      retryable: false,
      message:
        "This status change is no longer allowed because the order changed elsewhere. The list was refreshed so you can review its latest status.",
    }
  }

  if (info.code === "ORDER_ALREADY_PAID") {
    return {
      orderId: order.id,
      status: order.status,
      code: info.code,
      retryable: false,
      message:
        "This order is already paid, so it cannot be cancelled. The list was refreshed to show its latest payment status.",
    }
  }

  if (info.code === "PAYMENT_SESSION_EXPIRATION_FAILED") {
    return {
      orderId: order.id,
      status: "cancelled",
      code: info.code,
      retryable: true,
      message:
        "The Stripe Checkout Session could not be expired yet, so the order was left unchanged and its stock was not restored. You can safely retry the cancellation.",
    }
  }

  if (info.code === "NOT_FOUND") {
    return {
      orderId: order.id,
      status: order.status,
      code: info.code,
      retryable: false,
      message:
        "This order is no longer available for your store. The list was refreshed.",
    }
  }

  if (info.code === "MANAGER_STORE_NOT_ASSIGNED") {
    return {
      orderId: order.id,
      status: order.status,
      code: info.code,
      retryable: false,
      message:
        "No store is currently assigned to your manager account. The list was refreshed to check your store access.",
    }
  }

  return {
    orderId: order.id,
    status: order.status,
    code: info.code,
    retryable: false,
    message: info.message,
  }
}

function shouldRefreshAfterOrderError(code: string | undefined) {
  return (
    code === "INVALID_ORDER_STATUS" ||
    code === "ORDER_ALREADY_PAID" ||
    code === "NOT_FOUND" ||
    code === "MANAGER_STORE_NOT_ASSIGNED"
  )
}

function OrderItemsList({ order }: { order: Order }) {
  return (
    <ul className="space-y-2">
      {order.items.map((item, index) => (
        <li
          key={`${item.productId}-${index}`}
          className="flex items-start justify-between gap-3 text-sm"
        >
          <div className="min-w-0">
            <Link
              href={`/shop/${item.productId}`}
              className="rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.productName}
            </Link>
            <p className="text-xs text-muted-foreground">
              {formatPrice(item.unitPrice)} × {item.quantity} {item.unit}
              {item.discount > 0
                ? ` · ${formatPrice(item.discount)} discount`
                : ""}
            </p>
          </div>
          <span className="shrink-0 font-medium tabular-nums">
            {formatPrice(item.lineTotal)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function ManagerOrdersPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<OrdersResult | null>(null)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null)
  const [actionError, setActionError] = useState<OrderActionError | null>(
    null
  )

  const state: OrdersState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.page === page &&
          result.retry === retryCount &&
          result.refresh === refreshCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getManagerOrders({ page, limit: PAGE_SIZE })
      .then((data) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
            retry: retryCount,
            refresh: refreshCount,
            state: { status: "ready", data },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
            retry: retryCount,
            refresh: refreshCount,
            state: {
              status: "error",
              error: getManagerErrorInfo(
                error,
                "We couldn't load your store orders. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, page, retryCount, refreshCount])

  async function handleStatusUpdate(order: Order, status: OrderStatus) {
    if (updatingOrderId) return

    setUpdatingOrderId(order.id)
    setActionError(null)
    try {
      await updateManagerOrderStatus(order.id, status)
      toast.add({
        title:
          status === "cancelled" ? "Order cancelled" : "Order status updated",
        description:
          status === "cancelled"
            ? `${order.orderNumber} was cancelled and its reserved stock was restored.`
            : `${order.orderNumber} is now ${getOrderStatusLabel(status).toLowerCase()}.`,
        type: "success",
      })
      setRefreshCount((count) => count + 1)
    } catch (error) {
      const actionFailure = getOrderActionError(error, order)
      setActionError(actionFailure)
      if (shouldRefreshAfterOrderError(actionFailure.code)) {
        setRefreshCount((count) => count + 1)
      }
    } finally {
      setUpdatingOrderId(null)
    }
  }

  function retryCancellation() {
    if (state.status !== "ready" || !actionError) return
    const order = state.data.orders.find(
      (candidate) => candidate.id === actionError.orderId
    )
    if (!order) return
    setActionError(null)
    void handleStatusUpdate(order, "cancelled")
  }

  function goToPage(nextPage: number) {
    setPage(nextPage)
    setActionError(null)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const retryOrder =
    actionError && state.status === "ready"
      ? state.data.orders.find((order) => order.id === actionError.orderId)
      : undefined

  return (
    <section aria-labelledby="manager-orders-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="manager-orders-title"
            className="text-xl font-semibold tracking-tight"
          >
            Orders
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review orders for your assigned store and move them through the
            fulfilment workflow one step at a time.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setActionError(null)
            setRefreshCount((count) => count + 1)
          }}
        >
          <RefreshCw aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {actionError && state.status !== "error" && (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Order could not be updated</AlertTitle>
            <AlertDescription>{actionError.message}</AlertDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {actionError.retryable && retryOrder && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={Boolean(updatingOrderId)}
                onClick={retryCancellation}
              >
                {updatingOrderId === actionError.orderId ? (
                  <Spinner aria-hidden="true" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                Retry cancellation
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(updatingOrderId)}
              onClick={() => setActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </Alert>
      )}

      {sessionPending || state.status === "loading" ? (
        <OrdersSkeleton />
      ) : state.status === "error" ? (
        <ManagerAccessState
          title="Store orders could not be loaded"
          error={state.error}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : state.data.orders.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageOpen aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No orders yet</EmptyTitle>
            <EmptyDescription>
              Orders placed for your assigned store will appear here with
              fulfilment controls.
            </EmptyDescription>
          </EmptyHeader>
          <Button
            type="button"
            variant="outline"
            onClick={() => setRefreshCount((count) => count + 1)}
          >
            <RefreshCw aria-hidden="true" />
            Refresh
          </Button>
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Showing {state.data.orders.length} of {state.data.total} orders
            </p>
            {state.data.totalPages > 1 && (
              <p className="text-sm text-muted-foreground">
                Page {state.data.page} of {state.data.totalPages}
              </p>
            )}
          </div>

          <ul className="space-y-4">
            {state.data.orders.map((order) => {
              const nextStatus = getNextManagerOrderStatus(order.status)
              const canCancel = canManagerCancelOrder(order)
              const isUpdating = updatingOrderId === order.id
              const isBusy = Boolean(updatingOrderId)

              return (
                <li key={order.id}>
                  <Card size="sm">
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <CardTitle className="text-base">
                            {order.orderNumber}
                          </CardTitle>
                          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Clock aria-hidden="true" className="size-3.5" />
                              Placed{" "}
                              <time dateTime={order.createdAt}>
                                {formatOrderDate(order.createdAt)}
                              </time>
                            </span>
                            <span>{getPaymentMethodLabel(order.paymentMethod)}</span>
                          </p>
                        </div>
                        <OrderStatusBadges order={order} />
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-5">
                      <div className="grid gap-5 md:grid-cols-2">
                        <div className="space-y-3">
                          <h3 className="text-sm font-medium">Items</h3>
                          <OrderItemsList order={order} />
                        </div>

                        <div className="space-y-3">
                          <h3 className="text-sm font-medium">
                            Delivery details
                          </h3>
                          <div className="space-y-1 text-sm">
                            <p className="font-medium">
                              {order.deliveryDetails.recipientName}
                            </p>
                            <p className="text-muted-foreground">
                              {order.deliveryDetails.phone}
                            </p>
                            <p className="text-muted-foreground">
                              {order.deliveryDetails.address},{" "}
                              {order.deliveryDetails.area},{" "}
                              {order.deliveryDetails.city}
                            </p>
                            {order.deliveryDetails.notes && (
                              <p className="text-muted-foreground">
                                Notes: {order.deliveryDetails.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <dl className="flex flex-wrap justify-end gap-x-6 gap-y-2 border-t border-border pt-4 text-sm">
                        <div className="flex gap-2">
                          <dt className="text-muted-foreground">Subtotal</dt>
                          <dd className="tabular-nums">
                            {formatPrice(order.totals.subtotal)}
                          </dd>
                        </div>
                        <div className="flex gap-2">
                          <dt className="text-muted-foreground">Discount</dt>
                          <dd className="tabular-nums">
                            {formatPrice(order.totals.discount)}
                          </dd>
                        </div>
                        <div className="flex gap-2">
                          <dt className="text-muted-foreground">
                            Delivery fee
                          </dt>
                          <dd className="tabular-nums">
                            {formatPrice(order.totals.deliveryFee)}
                          </dd>
                        </div>
                        <div className="flex gap-2 font-semibold">
                          <dt>Total</dt>
                          <dd className="tabular-nums">
                            {formatPrice(order.totals.total)}
                          </dd>
                        </div>
                      </dl>
                    </CardContent>

                    <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border">
                      <p className="text-xs text-muted-foreground">
                        {nextStatus
                          ? `Next step: ${getOrderStatusLabel(nextStatus)}`
                          : order.status === "cancelled"
                            ? "Cancelled orders are final."
                            : "This order has reached the final fulfilment step."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {canCancel && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => {
                              setActionError(null)
                              setOrderToCancel(order)
                            }}
                            aria-label={`Cancel order ${order.orderNumber}`}
                          >
                            <Ban aria-hidden="true" />
                            Cancel order
                          </Button>
                        )}
                        {nextStatus && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusUpdate(order, nextStatus)
                            }
                            aria-label={`Mark order ${order.orderNumber} as ${getOrderStatusLabel(nextStatus)}`}
                          >
                            {isUpdating ? (
                              <Spinner aria-hidden="true" />
                            ) : (
                              <ArrowRight aria-hidden="true" />
                            )}
                            Mark as {getOrderStatusLabel(nextStatus)}
                          </Button>
                        )}
                      </div>
                    </CardFooter>
                  </Card>
                </li>
              )
            })}
          </ul>

          {state.data.totalPages > 1 && (
            <nav
              className="flex items-center justify-center gap-3"
              aria-label="Order pages"
            >
              <Button
                type="button"
                variant="outline"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1 || Boolean(updatingOrderId)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {state.data.page} of {state.data.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={() => goToPage(page + 1)}
                disabled={
                  page >= state.data.totalPages || Boolean(updatingOrderId)
                }
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}

      {orderToCancel && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open && !updatingOrderId) {
              setOrderToCancel(null)
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Cancel order {orderToCancel.orderNumber}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This cancels the unpaid order and restores its reserved stock.
                Cancellation is final and cannot be undone. For Stripe orders,
                the Checkout Session must be expired first.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={Boolean(updatingOrderId)}>
                Keep order
              </AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={Boolean(updatingOrderId)}
                onClick={() => {
                  const order = orderToCancel
                  setOrderToCancel(null)
                  void handleStatusUpdate(order, "cancelled")
                }}
              >
                {updatingOrderId === orderToCancel.id ? (
                  <Spinner aria-hidden="true" />
                ) : (
                  <Ban aria-hidden="true" />
                )}
                Cancel order
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </section>
  )
}
