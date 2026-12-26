"use client"

import { useEffect, useState } from "react"
import { RefreshCw, Wallet } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  getPaymentMethodLabel,
  getPaymentStatusLabel,
} from "@/components/checkout/order-summary-card"
import {
  AdminErrorAlert,
  getAdminErrorInfo,
  type AdminApiErrorInfo,
} from "@/components/admin/admin-feedback"
import {
  getAdminTransactions,
  type AdminTransaction,
  type AdminTransactionPage,
} from "@/lib/api/admin"
import type { PaymentStatus } from "@/lib/api/orders"
import { authClient } from "@/lib/auth-client"
import { formatPrice } from "@/lib/format-price"

const PAGE_SIZE = 20

type PaymentStatusFilter = PaymentStatus | ""

type TransactionsState =
  | { status: "loading" }
  | { status: "error"; error: AdminApiErrorInfo }
  | { status: "ready"; data: AdminTransactionPage }

type TransactionsResult = {
  sessionId: string
  page: number
  paymentStatus: PaymentStatusFilter
  retry: number
  refresh: number
  state: Exclude<TransactionsState, { status: "loading" }>
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
})

function formatDateTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return dateTimeFormatter.format(date)
}

function TransactionsSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true">
      <span className="sr-only">Loading transactions</span>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

function TransactionRow({ transaction }: { transaction: AdminTransaction }) {
  return (
    <TableRow>
      <TableCell>
        <div className="max-w-56 space-y-0.5 whitespace-normal">
          <p className="font-medium">{transaction.orderNumber}</p>
          <p className="break-all font-mono text-xs text-muted-foreground">
            Customer {transaction.customerId}
          </p>
          <p className="break-all font-mono text-xs text-muted-foreground">
            Store {transaction.storeId}
          </p>
        </div>
      </TableCell>
      <TableCell>
        <span className="whitespace-normal">
          {getPaymentMethodLabel(transaction.paymentMethod)}
        </span>
      </TableCell>
      <TableCell>
        <span className="font-medium tabular-nums">
          {formatPrice(transaction.amount)}
        </span>
      </TableCell>
      <TableCell>
        <Badge
          variant={
            transaction.paymentStatus === "paid" ? "default" : "secondary"
          }
        >
          {getPaymentStatusLabel(transaction.paymentStatus)}
        </Badge>
      </TableCell>
      <TableCell>
        {transaction.providerReference ? (
          <span className="block max-w-48 break-all font-mono text-xs">
            {transaction.providerReference}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        <time
          dateTime={transaction.createdAt}
          className="text-sm text-muted-foreground"
        >
          {formatDateTime(transaction.createdAt)}
        </time>
      </TableCell>
      <TableCell>
        {transaction.paidAt ? (
          <time
            dateTime={transaction.paidAt}
            className="text-sm text-muted-foreground"
          >
            {formatDateTime(transaction.paidAt)}
          </time>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
    </TableRow>
  )
}

export function AdminTransactionsPage() {
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id
  const [page, setPage] = useState(1)
  const [paymentStatus, setPaymentStatus] =
    useState<PaymentStatusFilter>("")
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [result, setResult] = useState<TransactionsResult | null>(null)

  const state: TransactionsState =
    !authSessionId
      ? { status: "loading" }
      : result?.sessionId === authSessionId &&
          result.page === page &&
          result.paymentStatus === paymentStatus &&
          result.retry === retryCount &&
          result.refresh === refreshCount
        ? result.state
        : { status: "loading" }

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getAdminTransactions({
      page,
      limit: PAGE_SIZE,
      paymentStatus: paymentStatus || undefined,
    })
      .then((data) => {
        if (active) {
          setResult({
            sessionId: authSessionId,
            page,
            paymentStatus,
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
            paymentStatus,
            retry: retryCount,
            refresh: refreshCount,
            state: {
              status: "error",
              error: getAdminErrorInfo(
                error,
                "We couldn't load transactions. Please try again."
              ),
            },
          })
        }
      })

    return () => {
      active = false
    }
  }, [authSessionId, page, paymentStatus, retryCount, refreshCount])

  function clearFilter() {
    setPaymentStatus("")
    setPage(1)
  }

  function goToPage(nextPage: number) {
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <section aria-labelledby="admin-transactions-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="admin-transactions-title"
            className="text-xl font-semibold tracking-tight"
          >
            Transactions
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review Stripe payments and Cash on Delivery transactions across the
            platform, optionally filtered by payment status.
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

      <div className="max-w-xs space-y-2">
        <Label htmlFor="admin-transaction-status">Payment status</Label>
        <NativeSelect
          id="admin-transaction-status"
          name="paymentStatus"
          className="w-full"
          value={paymentStatus}
          onChange={(event) => {
            setPaymentStatus(event.currentTarget.value as PaymentStatusFilter)
            setPage(1)
          }}
        >
          <NativeSelectOption value="">All transactions</NativeSelectOption>
          <NativeSelectOption value="paid">Paid</NativeSelectOption>
          <NativeSelectOption value="unpaid">Unpaid</NativeSelectOption>
        </NativeSelect>
      </div>

      {sessionPending || state.status === "loading" ? (
        <TransactionsSkeleton />
      ) : state.status === "error" ? (
        <AdminErrorAlert
          title="Transactions could not be loaded"
          error={state.error}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : state.data.transactions.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Wallet aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              {paymentStatus
                ? `No ${getPaymentStatusLabel(paymentStatus).toLowerCase()} transactions`
                : "No transactions yet"}
            </EmptyTitle>
            <EmptyDescription>
              {paymentStatus
                ? `No ${getPaymentStatusLabel(paymentStatus).toLowerCase()} Stripe payments or Cash on Delivery orders were found.`
                : "Stripe payments and Cash on Delivery orders will appear here once customers start ordering."}
            </EmptyDescription>
          </EmptyHeader>
          {paymentStatus ? (
            <Button type="button" variant="outline" onClick={clearFilter}>
              Clear filter
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => setRefreshCount((count) => count + 1)}
            >
              <RefreshCw aria-hidden="true" />
              Refresh
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Showing {state.data.transactions.length} of {state.data.total}{" "}
              transactions
              {paymentStatus
                ? ` · ${getPaymentStatusLabel(paymentStatus)}`
                : ""}
            </p>
            {state.data.totalPages > 1 && (
              <p className="text-sm text-muted-foreground">
                Page {state.data.page} of {state.data.totalPages}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-border">
            <Table className="min-w-[1040px]">
              <TableCaption className="sr-only">
                Stripe and Cash on Delivery transactions
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Order</TableHead>
                  <TableHead scope="col">Method</TableHead>
                  <TableHead scope="col">Amount</TableHead>
                  <TableHead scope="col">Payment status</TableHead>
                  <TableHead scope="col">Provider reference</TableHead>
                  <TableHead scope="col">Created</TableHead>
                  <TableHead scope="col">Paid at</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.data.transactions.map((transaction) => (
                  <TransactionRow
                    key={`${transaction.paymentMethod}-${transaction.id}`}
                    transaction={transaction}
                  />
                ))}
              </TableBody>
            </Table>
          </div>

          {state.data.totalPages > 1 && (
            <nav
              className="flex items-center justify-center gap-3"
              aria-label="Transaction pages"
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
