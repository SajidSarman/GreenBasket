"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowRight,
  CircleAlert,
  PackageOpen,
  RefreshCw,
  ShoppingBag,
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
import { OrderStatusBadges } from "@/components/checkout/order-summary-card"
import {
  getCustomerOrders,
  type Order,
  type OrderListPage,
} from "@/lib/api/orders"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

const PAGE_SIZE = 10

type OrdersState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: OrderListPage }

type OrdersResult = {
  sessionId: string
  page: number
  retry: number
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

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function OrdersSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading your orders</span>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-36 w-full rounded-2xl" />
      ))}
    </div>
  )
}

function OrderItemsPreview({ order }: { order: Order }) {
  const visibleItems = order.items.slice(0, 2)
  const remainingItems = order.items.length - visibleItems.length

  return (
    <p className="text-sm text-muted-foreground">
      {visibleItems.map((item, index) => (
        <span key={`${item.productId}-${index}`}>
          {index > 0 ? ", " : null}
          <Link
            href={`/shop/${item.productId}`}
            className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {item.productName}
          </Link>
          {` × ${item.quantity}`}
        </span>
      ))}
      {remainingItems > 0
        ? ` and ${remainingItems} more ${remainingItems === 1 ? "item" : "items"}`
        : null}
    </p>
  )
}

export function MyOrdersPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [page, setPage] = useState(1)
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState<OrdersResult | null>(null)

  const state: OrdersState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.page === page &&
          result.retry === retryCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getCustomerOrders({ page, limit: PAGE_SIZE })
      .then((data) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
            retry: retryCount,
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
            state: {
              status: "error",
              message: getErrorMessage(
                error,
                "We couldn't load your orders. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, page, retryCount])

  function goToPage(nextPage: number) {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <section aria-labelledby="orders-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="orders-title"
            className="text-xl font-semibold tracking-tight"
          >
            My orders
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your orders, open details, and cancel eligible pending
            orders.
          </p>
        </div>
        <Button
          render={<Link href="/shop" />}
          nativeButton={false}
          variant="outline"
        >
          <ShoppingBag aria-hidden="true" />
          Continue shopping
        </Button>
      </div>

      {sessionPending || state.status === "loading" ? (
        <OrdersSkeleton />
      ) : state.status === "error" ? (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Orders could not be loaded</AlertTitle>
            <AlertDescription>{state.message}</AlertDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </Alert>
      ) : state.data.orders.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageOpen aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No orders yet</EmptyTitle>
            <EmptyDescription>
              When you place an order, it will appear here with its latest
              status and payment details.
            </EmptyDescription>
          </EmptyHeader>
          <Button render={<Link href="/shop" />} nativeButton={false}>
            Browse the shop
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
                          <Link
                            href={`/customer/orders/${order.id}`}
                            className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {order.orderNumber}
                          </Link>
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          Placed{" "}
                          <time dateTime={order.createdAt}>
                            {formatOrderDate(order.createdAt)}
                          </time>
                        </p>
                      </div>
                      <OrderStatusBadges order={order} />
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <OrderItemsPreview order={order} />
                      <p className="text-xs text-muted-foreground">
                        {order.items.length}{" "}
                        {order.items.length === 1 ? "line item" : "line items"}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <p className="text-base font-semibold">
                        {formatPrice(order.totals.total)}
                      </p>
                      <Button
                        render={
                          <Link href={`/customer/orders/${order.id}`} />
                        }
                        nativeButton={false}
                        variant="outline"
                        size="sm"
                      >
                        View details
                        <ArrowRight aria-hidden="true" />
                      </Button>
                    </div>
                  </CardContent>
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
