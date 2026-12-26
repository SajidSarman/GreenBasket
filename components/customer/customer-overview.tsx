"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts"
import {
  CircleAlert,
  Clock,
  CircleCheck,
  CircleX,
  PackageOpen,
  RefreshCw,
  ShoppingBag,
  Wallet,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
  getCustomerOverview,
  type CustomerOverview,
} from "@/lib/api/customer"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

type OverviewState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; overview: CustomerOverview }

type OverviewResult = {
  sessionId: string
  retry: number
  state: Exclude<OverviewState, { status: "loading" }>
}

const spendingChartConfig = {
  amount: {
    label: "Spent",
    color: "var(--chart-2)",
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

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading your account overview</span>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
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

export function CustomerOverview() {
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
    void getCustomerOverview()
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
              message: getErrorMessage(
                error,
                "We couldn't load your account overview. Please try again."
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
      <Alert
        variant="destructive"
        className="items-center sm:grid-cols-[auto_1fr_auto]"
      >
        <CircleAlert aria-hidden="true" />
        <div>
          <AlertTitle>Overview could not be loaded</AlertTitle>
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
    )
  }

  const { summary, spendingChart, recentOrders } = state.overview
  const hasSpendingData =
    spendingChart.length > 0 && spendingChart.some((point) => point.amount > 0)
  const highestSpending = spendingChart.reduce(
    (highest, point) => Math.max(highest, point.amount),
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
            A summary of your orders and spending.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            render={<Link href="/customer/orders" />}
            nativeButton={false}
            variant="outline"
          >
            <ShoppingBag aria-hidden="true" />
            My orders
          </Button>
          <Button render={<Link href="/profile" />} nativeButton={false}>
            Edit profile
          </Button>
        </div>
      </div>

      <section aria-label="Order summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard
          label="Total orders"
          value={String(summary.totalOrders)}
          icon={<ShoppingBag aria-hidden="true" className="size-4" />}
          accent="text-primary"
        />
        <SummaryCard
          label="Pending"
          value={String(summary.pendingOrders)}
          icon={<Clock aria-hidden="true" className="size-4" />}
          accent="text-amber-600 dark:text-amber-400"
        />
        <SummaryCard
          label="Delivered"
          value={String(summary.deliveredOrders)}
          icon={<CircleCheck aria-hidden="true" className="size-4" />}
          accent="text-primary"
        />
        <SummaryCard
          label="Cancelled"
          value={String(summary.cancelledOrders)}
          icon={<CircleX aria-hidden="true" className="size-4" />}
          accent="text-destructive"
        />
        <SummaryCard
          label="Total spent"
          value={formatPrice(summary.totalSpent)}
          icon={<Wallet aria-hidden="true" className="size-4" />}
          accent="text-primary"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Spending over the last 30 days</CardTitle>
            <CardDescription>
              Paid orders only, grouped by day in Asia/Dhaka.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {spendingChart.length === 0 ? (
              <Empty className="min-h-56 border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Wallet aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No spending data yet</EmptyTitle>
                  <EmptyDescription>
                    Paid orders will appear in this chart.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : !hasSpendingData ? (
              <Empty className="min-h-56 border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Wallet aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>No spending in the last 30 days</EmptyTitle>
                  <EmptyDescription>
                    Your paid orders from the last 30 days will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <>
                <ChartContainer
                  config={spendingChartConfig}
                  className="aspect-auto h-64 w-full"
                  role="img"
                  aria-label="Daily spending amount over the last 30 days"
                >
                  <AreaChart
                    data={spendingChart}
                    margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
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
                      tickLine={false}
                      axisLine={false}
                      width={52}
                      tickFormatter={(value: number) =>
                        formatPrice(Math.max(0, value)).replace("BDT ", "")
                      }
                    />
                    <ChartTooltip
                      cursor={false}
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => {
                            const point = payload?.[0]?.payload as
                              | { date?: string }
                              | undefined
                            return point?.date ?? ""
                          }}
                          formatter={(value) =>
                            typeof value === "number"
                              ? formatPrice(Math.max(0, Math.round(value)))
                              : String(value)
                          }
                        />
                      }
                    />
                    <Area
                      dataKey="amount"
                      type="monotone"
                      fill="var(--color-amount)"
                      fillOpacity={0.25}
                      stroke="var(--color-amount)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ChartContainer>
                <table className="sr-only">
                  <caption>Spending over the last 30 days</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {spendingChart.map((point) => (
                      <tr key={point.date}>
                        <td>{point.date}</td>
                        <td>{formatPrice(point.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-muted-foreground">
                  Highest daily spending:{" "}
                  {formatPrice(
                    Math.max(0, Math.round(highestSpending))
                  )}
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="text-lg">Recent orders</CardTitle>
                <CardDescription>Your latest orders.</CardDescription>
              </div>
              <Link
                href="/customer/orders"
                className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View all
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
                    Browse the shop and place your first order.
                  </EmptyDescription>
                </EmptyHeader>
                <Button render={<Link href="/shop" />} nativeButton={false}>
                  Start shopping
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
                      <p className="font-medium">
                        <Link
                          href={`/customer/orders/${order.id}`}
                          className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {order.orderNumber}
                        </Link>
                      </p>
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
    </div>
  )
}
