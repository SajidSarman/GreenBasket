import type { ReactNode } from "react"
import Link from "next/link"
import { Banknote, CreditCard, MapPin, Phone, Truck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/api/orders"
import { formatPrice } from "@/lib/format-price"

const orderStatusLabels: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  ready_for_delivery: "Ready for delivery",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
}

export function getOrderStatusLabel(status: OrderStatus) {
  return orderStatusLabels[status]
}

export function getPaymentMethodLabel(method: PaymentMethod) {
  return method === "stripe" ? "Stripe online payment" : "Cash on Delivery"
}

export function getPaymentStatusLabel(status: PaymentStatus) {
  return status === "paid" ? "Paid" : "Unpaid"
}

function getPaymentStatusBadgeVariant(status: PaymentStatus) {
  return status === "paid" ? "default" : "secondary"
}

export function OrderStatusBadges({ order }: { order: Order }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="outline">{getOrderStatusLabel(order.status)}</Badge>
      <Badge variant={getPaymentStatusBadgeVariant(order.paymentStatus)}>
        {getPaymentStatusLabel(order.paymentStatus)}
      </Badge>
    </div>
  )
}

export function OrderSummaryCard({
  order,
  actions,
}: {
  order: Order
  actions?: ReactNode
}) {
  const { deliveryDetails, totals } = order

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Order</p>
            <CardTitle className="mt-1 text-xl">
              {order.orderNumber}
            </CardTitle>
          </div>
          <OrderStatusBadges order={order} />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <section aria-label="Order items" className="space-y-3">
          <h2 className="text-sm font-medium">Items</h2>
          <ul className="divide-y divide-border">
            {order.items.map((item, index) => (
              <li
                key={`${item.productId}-${index}`}
                className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    <Link
                      href={`/shop/${item.productId}`}
                      className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {item.productName}
                    </Link>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.quantity} × {formatPrice(item.unitPrice)} /{" "}
                    {item.unit}
                  </p>
                  {item.discount > 0 && (
                    <p className="mt-1 text-xs text-primary">
                      Discount: -{formatPrice(item.discount)}
                    </p>
                  )}
                </div>
                <p className="shrink-0 font-medium">
                  {formatPrice(item.lineTotal)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-label="Delivery details"
          className="space-y-3 border-t border-border pt-6"
        >
          <h2 className="text-sm font-medium">Delivery details</h2>
          <div className="flex items-start gap-3 text-sm">
            <MapPin
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <div className="min-w-0 space-y-1">
              <p className="font-medium">{deliveryDetails.recipientName}</p>
              <p className="text-muted-foreground">
                {deliveryDetails.address}, {deliveryDetails.area},{" "}
                {deliveryDetails.city}
              </p>
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <Phone aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="break-words">{deliveryDetails.phone}</span>
              </p>
              {deliveryDetails.notes && (
                <p className="text-muted-foreground">
                  Notes: {deliveryDetails.notes}
                </p>
              )}
            </div>
          </div>
        </section>

        <section
          aria-label="Payment summary"
          className="space-y-4 border-t border-border pt-6"
        >
          <h2 className="text-sm font-medium">Payment summary</h2>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {order.paymentMethod === "stripe" ? (
              <CreditCard aria-hidden="true" className="size-4 shrink-0" />
            ) : (
              <Banknote aria-hidden="true" className="size-4 shrink-0" />
            )}
            {getPaymentMethodLabel(order.paymentMethod)}
          </p>
          <dl className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium">
                {formatPrice(totals.subtotal)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Discount</dt>
              <dd className="font-medium">
                {totals.discount > 0
                  ? `-${formatPrice(totals.discount)}`
                  : formatPrice(0)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <Truck aria-hidden="true" className="size-4 shrink-0" />
                Delivery fee
              </dt>
              <dd className="font-medium">
                {formatPrice(totals.deliveryFee)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatPrice(totals.total)}</dd>
            </div>
          </dl>
        </section>
      </CardContent>

      {actions && (
        <CardFooter className="border-t border-border">{actions}</CardFooter>
      )}
    </Card>
  )
}
