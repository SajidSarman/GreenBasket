"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts"
import {
  Clock,
  Package,
  PackageOpen,
  RefreshCw,
  ShoppingBag,
  TriangleAlert,
  Wallet,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/components/checkout/order-summary-card"
import {
  ManagerAccessState,
  getManagerErrorInfo,
  type ManagerApiErrorInfo,
} from "@/components/manager/manager-feedback"
import {
  getManagerOverview,
  type ManagerOverview,
} from "@/lib/api/manager"
import type { OrderStatus } from "@/lib/api/orders"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

type OverviewState =
  | { status: "loading" }
  | { status: "error"; error: ManagerApiErrorInfo }
  | { status: "ready"; overview: ManagerOverview }

type OverviewResult = {
  sessionId: string
  retry: number
  state: Exclude<OverviewState, { status: "loading" }>
}

const salesChartConfig = {
  revenue: {
    label: "Paid revenue",
    color: "var(--chart-2)",
  },
  orderCount: {
    label: "Orders",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig

const orderStatusChartConfig = {
  count: {
    label: "Orders",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig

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

function formatChartDate(value: string) {
  const [, month, day] = value.split("-")
  return month && day ? `${month}/${day}` : value
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading your store overview</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string
  value: string
  icon: React.ReactNode
  accent: string
}) {
  return (
    <Card size="sm">
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{label}</p>
          <span className={accent}>{icon}</span>
        </div>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
      </CardContent>
    </Card>
  )
}

export function ManagerOverview() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [retryCount, setRetryCount] = useState(0)
  const [result, setResult] = useState<OverviewResult | null>(null)

  const state: OverviewState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId && result.retry === retryCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getManagerOverview()
      .then((overview) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            retry: retryCount,
            state: { status: "ready", overview },
          })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            retry: retryCount,
            state: {
              status: "error",
              error: getManagerErrorInfo(
                error,
                "We couldn't load your store overview. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, retryCount])

  if (sessionPending || state.status === "loading") {
    return <OverviewSkeleton />
  }

  if (state.status === "error") {
    return (
      <ManagerAccessState
        title="Store overview could not be loaded"
        error={state.error}
        onRetry={() => setRetryCount((count) => count + 1)}
      />
    )
  }

  const { summary, ordersByStatus, salesChart, recentOrders } = state.overview
  const hasSalesData = salesChart.some(
    (point) => point.orderCount > 0 || point.revenue > 0
  )
  const hasStatusData = ordersByStatus.some((entry) => entry.count > 0)
  const chartOrderCount = salesChart.reduce(
    (sum, point) => sum + point.orderCount,
    0
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="dashboard-overview-title"
            className="text-xl font-semibold tracking-tight"
          >
            Overview
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Store products, orders, and revenue for your assigned store.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            render={<Link href="/manager/products" />}
            nativeButton={false}
            variant="outline"
          >
            <Package aria-hidden="true" />
            Products
          </Button>
          <Button render={<Link href="/manager/orders" />} nativeButton={false}>
            <ShoppingBag aria-hidden="true" />
            Orders
          </Button>
        </div>
      </div>

      <section
        aria-label="Store summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <SummaryCard
          label="Total products"
          value={String(summary.totalProducts)}
          icon={<Package aria-hidden="true" className="size-4" />}
          accent="text-primary"
        />
        <SummaryCard
          label="Low stock (≤5)"
          value={String(summary.lowStockProducts)}
          icon={<TriangleAlert aria-hidden="true" className="size-4" />}
          accent="text-amber-600 dark:text-amber-400"
        />
        <SummaryCard
          label="Total orders"
          value={String(summary.totalOrders)}
          icon={<ShoppingBag aria-hidden="true" className="size-4" />}
          accent="text-primary"
        />
        <SummaryCard
          label="Pending orders"
          value={String(summary.pendingOrders)}
          icon={<Clock aria-hidden="true" className="size-4" />}
          accent="text-amber-600 dark:text-amber-400"
        />
        <SummaryCard
          label="Paid revenue"
          value={formatPrice(summary.paidRevenue)}
          icon={<Wallet aria-hidden="true" className="size-4" />}
          accent="text-primary"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Sales over the last 30 days
            </CardTitle>
            <CardDescription>
              Paid revenue and all order counts, grouped by day in Asia/Dhaka.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {salesChart.length === 0 ? (
              <Empty className="min-h-60 border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShoppingBag aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No sales data yet</EmptyTitle>
                  <EmptyDescription>
                    Orders from the last 30 days will appear in this chart.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : !hasSalesData ? (
              <Empty className="min-h-60 border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShoppingBag aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No sales in the last 30 days</EmptyTitle>
                  <EmptyDescription>
                    New orders and paid revenue will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                <ChartContainer
                  config={salesChartConfig}
                  className="aspect-auto h-72 w-full"
                  role="img"
                  aria-label="Daily paid revenue and order count over the last 30 days"
                >
                  <ComposedChart
                    data={salesChart}
                    margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      minTickGap={24}
                      tickFormatter={formatChartDate}
                    />
                    <YAxis
                      yAxisId="revenue"
                      tickLine={false}
                      axisLine={false}
                      width={64}
                      tickFormatter={(value: number) =>
                        formatPrice(Math.max(0, Math.round(value))).replace(
                          "BDT ",
                          ""
                        )
                      }
                    />
                    <YAxis
                      yAxisId="orders"
                      orientation="right"
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      width={32}
                    />
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => {
                            const point = payload?.[0]?.payload as
                              | { date?: string }
                              | undefined
                            return point?.date ?? ""
                          }}
                          formatter={(value, name) => {
                            const numericValue =
                              typeof value === "number"
                                ? value
                                : Number(value)
                            const seriesName = String(name)
                            return (
                              <div className="flex w-full items-center justify-between gap-4">
                                <span className="text-muted-foreground">
                                  {seriesName === "revenue"
                                    ? "Paid revenue"
                                    : "Orders"}
                                </span>
                                <span className="font-mono font-medium tabular-nums">
                                  {seriesName === "revenue"
                                    ? formatPrice(
                                        Math.max(0, Math.round(numericValue))
                                      )
                                    : `${Math.max(0, Math.round(numericValue)).toLocaleString()} orders`}
                                </span>
                              </div>
                            )
                          }}
                        />
                      }
                    />
                    <Area
                      yAxisId="revenue"
                      dataKey="revenue"
                      type="monotone"
                      fill="var(--color-revenue)"
                      fillOpacity={0.2}
                      stroke="var(--color-revenue)"
                      strokeWidth={2}
                    />
                    <Line
                      yAxisId="orders"
                      dataKey="orderCount"
                      type="monotone"
                      stroke="var(--color-orderCount)"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>Sales over the last 30 days</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Orders</th>
                      <th scope="col">Paid revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesChart.map((point) => (
                      <tr key={point.date}>
                        <td>{point.date}</td>
                        <td>{point.orderCount}</td>
                        <td>{formatPrice(point.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-muted-foreground">
                  {chartOrderCount.toLocaleString()}{" "}
                  {chartOrderCount === 1 ? "order" : "orders"} recorded in the
                  chart period.
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Orders by status</CardTitle>
            <CardDescription>
              Current status distribution for your store&apos;s orders.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ordersByStatus.length === 0 ? (
              <Empty className="min-h-60 border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShoppingBag aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No order status data</EmptyTitle>
                  <EmptyDescription>
                    Store orders will be grouped by status here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : !hasStatusData ? (
              <Empty className="min-h-60 border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShoppingBag aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No orders yet</EmptyTitle>
                  <EmptyDescription>
                    Order status counts will appear after your store receives
                    orders.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                <ChartContainer
                  config={orderStatusChartConfig}
                  className="aspect-auto h-72 w-full"
                  role="img"
                  aria-label="Order count by current order status"
                >
                  <BarChart
                    data={ordersByStatus}
                    layout="vertical"
                    margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="status"
                      width={122}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value: string) =>
                        getOrderStatusLabel(value as OrderStatus)
                      }
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => {
                            const point = payload?.[0]?.payload as
                              | { status?: OrderStatus }
                              | undefined
                            return point?.status
                              ? getOrderStatusLabel(point.status)
                              : ""
                          }}
                          formatter={(value) => {
                            const count =
                              typeof value === "number"
                                ? value
                                : Number(value)
                            return (
                              <div className="flex w-full items-center justify-between gap-4">
                                <span className="text-muted-foreground">
                                  Orders
                                </span>
                                <span className="font-mono font-medium tabular-nums">
                                  {Math.max(0, Math.round(count)).toLocaleString()}
                                </span>
                              </div>
                            )
                          }}
                        />
                      }
                    />
                    <Bar
                      dataKey="count"
                      fill="var(--color-count)"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>Orders by status</caption>
                  <thead>
                    <tr>
                      <th scope="col">Status</th>
                      <th scope="col">Orders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersByStatus.map((entry) => (
                      <tr key={entry.status}>
                        <td>{getOrderStatusLabel(entry.status)}</td>
                        <td>{entry.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Recent orders</CardTitle>
              <CardDescription>
                The five most recent orders for your store.
              </CardDescription>
            </div>
            <Link
              href="/manager/orders"
              className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              View all orders
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <Empty className="min-h-56 border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PackageOpen aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>No orders yet</EmptyTitle>
                <EmptyDescription>
                  Orders for your assigned store will appear here.
                </EmptyDescription>
              </EmptyHeader>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                <RefreshCw aria-hidden="true" />
                Refresh
              </Button>
            </Empty>
          ) : (
            <ul className="divide-y divide-border">
              {recentOrders.map((order) => (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-medium">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      <time dateTime={order.createdAt}>
                        {formatOrderDate(order.createdAt)}
                      </time>
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <p className="font-semibold">{formatPrice(order.total)}</p>
                    <div className="flex flex-wrap justify-end gap-1">
                      <Badge variant="outline">
                        {getOrderStatusLabel(order.status)}
                      </Badge>
                      <Badge
                        variant={
                          order.paymentStatus === "paid"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {getPaymentStatusLabel(order.paymentStatus)}
                      </Badge>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
