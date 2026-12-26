"use client"

import { useEffect, useState } from "react"
import { Clock, PackageOpen, RefreshCw } from "lucide-react"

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
import {
  OrderStatusBadges,
  getPaymentMethodLabel,
} from "@/components/checkout/order-summary-card"
import {
  AdminErrorAlert,
  getAdminErrorInfo,
  type AdminApiErrorInfo,
} from "@/components/admin/admin-feedback"
import {
  getAdminOrders,
  type AdminOrderListPage,
} from "@/lib/api/admin"
import type { Order } from "@/lib/api/orders"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

const PAGE_SIZE = 10

type OrdersState =
  | { status: "loading" }
  | { status: "error"; error: AdminApiErrorInfo }
  | { status: "ready"; data: AdminOrderListPage }

type OrdersResult = {
  sessionId: string
  page: number
  retry: number
  refresh: number
  state: Exclude<OrdersState, { status: "loading" }>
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
      <span className="sr-only">Loading platform orders</span>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-64 w-full rounded-2xl" />
      ))}
    </div>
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
            <p className="font-medium">{item.productName}</p>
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

export function AdminOrdersPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<OrdersResult | null>(null)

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
    void getAdminOrders({ page, limit: PAGE_SIZE })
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
              error: getAdminErrorInfo(
                error,
                "We couldn't load platform orders. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, page, retryCount, refreshCount])

  function goToPage(nextPage: number) {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <section aria-labelledby="admin-orders-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="admin-orders-title"
            className="text-xl font-semibold tracking-tight"
          >
            Orders
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review every platform order across all stores. Order status changes
            are handled by the assigned store manager.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setRefreshCount((count) => count + 1)}
        >
          <RefreshCw aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {sessionPending || state.status === "loading" ? (
        <OrdersSkeleton />
      ) : state.status === "error" ? (
        <AdminErrorAlert
          title="Platform orders could not be loaded"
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
              Orders placed by customers across any store will appear here.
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
            {state.data.orders.map((order) => (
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

                      <div className="space-y-4">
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

                        <dl className="space-y-1 text-xs text-muted-foreground">
                          <div className="flex flex-wrap gap-x-2">
                            <dt className="font-medium text-foreground">
                              Customer
                            </dt>
                            <dd className="break-all font-mono">
                              {order.customerId}
                            </dd>
                          </div>
                          <div className="flex flex-wrap gap-x-2">
                            <dt className="font-medium text-foreground">
                              Store
                            </dt>
                            <dd className="break-all font-mono">
                              {order.storeId}
                            </dd>
                          </div>
                        </dl>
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
                        <dt className="text-muted-foreground">Delivery fee</dt>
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

                  <CardFooter className="border-t border-border">
                    <p className="text-xs text-muted-foreground">
                      Last updated{" "}
                      <time dateTime={order.updatedAt}>
                        {formatOrderDate(order.updatedAt)}
                      </time>
                    </p>
                  </CardFooter>
                </Card>
              </li>
            ))}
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
                disabled={page <= 1}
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
                disabled={page >= state.data.totalPages}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
