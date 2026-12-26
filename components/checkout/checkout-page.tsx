"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  Banknote,
  CircleAlert,
  CircleCheck,
  CreditCard,
  PackageOpen,
  RefreshCw,
  ShoppingCart,
  Truck,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import {
  getCurrentCartSummary,
  publishCartQuantity,
  type CartSummary,
} from "@/lib/api/cart"
import { ApiClientError } from "@/lib/api/client"
import {
  createOrder,
  DELIVERY_FEE_MINOR_UNITS,
  getOrderById,
  type DeliveryDetails,
  type Order,
  type PaymentMethod,
} from "@/lib/api/orders"
import { createStripeCheckoutSession } from "@/lib/api/payments"
import { getCurrentUserProfile } from "@/lib/api/users"
import { authClient } from "@/lib/auth-client"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import {
  clearPendingStripeOrder,
  getPendingStripeOrder,
  savePendingStripeOrder,
} from "@/lib/checkout-pending"
import { formatPrice } from "@/lib/format-price"
import { OrderSummaryCard } from "@/components/checkout/order-summary-card"

type CartState =
  | { status: "loading" }
  | { status: "error"; message: string; code?: string }
  | { status: "ready"; cart: CartSummary }

type CartResult = {
  sessionId: string
  retry: number
  state: Exclude<CartState, { status: "loading" }>
}

type PendingOrderState =
  | { status: "checking" }
  | { status: "none" }
  | { status: "error"; message: string }
  | { status: "ready"; order: Order }

type PendingOrderResult = {
  sessionId: string
  retry: number
  state: PendingOrderState
}

type DeliveryField = keyof DeliveryDetails

type DeliveryFormValues = {
  recipientName: string
  phone: string
  address: string
  city: string
  area: string
  notes: string
}

type DeliveryFieldErrors = Partial<Record<DeliveryField, string>>

type SubmitStatus = "idle" | "creating_order" | "starting_payment"
type SavedAddressStatus = "loading" | "prefilled" | "empty" | "error"

const deliveryLimits: Record<DeliveryField, number> = {
  recipientName: 100,
  phone: 30,
  address: 300,
  city: 100,
  area: 100,
  notes: 500,
}

const deliveryLabels: Record<DeliveryField, string> = {
  recipientName: "Recipient name",
  phone: "Contact number",
  address: "Delivery address",
  city: "City",
  area: "Area",
  notes: "Delivery notes",
}

const deliveryFieldIds: Record<DeliveryField, string> = {
  recipientName: "checkout-recipient-name",
  phone: "checkout-phone",
  address: "checkout-address",
  city: "checkout-city",
  area: "checkout-area",
  notes: "checkout-notes",
}

const requiredDeliveryFields: Array<Exclude<DeliveryField, "notes">> = [
  "recipientName",
  "phone",
  "address",
  "city",
  "area",
]

const initialFormValues: DeliveryFormValues = {
  recipientName: "",
  phone: "",
  address: "",
  city: "",
  area: "",
  notes: "",
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function validateDeliveryForm(values: DeliveryFormValues) {
  const errors: DeliveryFieldErrors = {}

  for (const field of requiredDeliveryFields) {
    const trimmed = values[field].trim()
    if (!trimmed) {
      errors[field] = `${deliveryLabels[field]} is required.`
    } else if (trimmed.length > deliveryLimits[field]) {
      errors[field] = `${deliveryLabels[field]} must be ${deliveryLimits[field]} characters or fewer.`
    }
  }

  const trimmedNotes = values.notes.trim()
  if (trimmedNotes.length > deliveryLimits.notes) {
    errors.notes = `${deliveryLabels.notes} must be ${deliveryLimits.notes} characters or fewer.`
  }

  return errors
}

async function loadPendingOrderState(): Promise<PendingOrderState> {
  const pendingOrder = getPendingStripeOrder()
  if (!pendingOrder) {
    return { status: "none" }
  }

  try {
    const order = await getOrderById(pendingOrder.orderId)

    if (
      order.paymentMethod !== "stripe" ||
      order.paymentStatus === "paid" ||
      order.status === "cancelled"
    ) {
      clearPendingStripeOrder()
      return { status: "none" }
    }

    return { status: "ready", order }
  } catch (error) {
    if (
      error instanceof ApiClientError &&
      (error.status === 404 || error.code === "NOT_FOUND")
    ) {
      clearPendingStripeOrder()
      return { status: "none" }
    }

    const code = error instanceof ApiClientError ? error.code : undefined
    const message =
      code === "FORBIDDEN"
        ? "Only the customer who placed this order can continue its payment."
        : getErrorMessage(
            error,
            "We couldn't load your pending payment. Please try again."
          )

    return { status: "error", message }
  }
}

function CheckoutSkeleton() {
  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading checkout</span>
      <div className="space-y-4">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-96 w-full rounded-2xl" />
    </div>
  )
}

export function CheckoutPage() {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const authSessionId = session?.session.id

  const [cartRetryCount, setCartRetryCount] = useState(0)
  const [cartResult, setCartResult] = useState<CartResult | null>(null)
  const [pendingRetryCount, setPendingRetryCount] = useState(0)
  const [pendingResult, setPendingResult] =
    useState<PendingOrderResult | null>(null)
  const [formValues, setFormValues] =
    useState<DeliveryFormValues>(initialFormValues)
  const [savedAddressStatus, setSavedAddressStatus] =
    useState<SavedAddressStatus>("loading")
  const hasEditedDeliveryForm = useRef(false)
  const [fieldErrors, setFieldErrors] = useState<DeliveryFieldErrors>({})
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("stripe")
  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>("idle")
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null)

  const cartState: CartState = !authSessionId
    ? { status: "loading" }
    : cartResult?.sessionId === authSessionId &&
        cartResult.retry === cartRetryCount
      ? cartResult.state
      : { status: "loading" }
  const cart = cartState.status === "ready" ? cartState.cart : null

  const pendingState: PendingOrderState =
    authSessionId &&
    pendingResult?.sessionId === authSessionId &&
    pendingResult.retry === pendingRetryCount
      ? pendingResult.state
      : { status: "checking" }

  useEffect(() => {
    if (sessionPending || session) return

    const callbackURL = getSafeRedirectPath("/checkout")
    router.replace(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
  }, [router, session, sessionPending])

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getCurrentUserProfile()
      .then((profile) => {
        if (!active) return

        const savedAddress =
          profile.role === "customer" ? profile.deliveryAddress : null
        if (!savedAddress) {
          setSavedAddressStatus("empty")
          return
        }

        if (!hasEditedDeliveryForm.current) {
          setFormValues((current) => ({
            recipientName: savedAddress.recipientName,
            phone: savedAddress.phone,
            address: savedAddress.address,
            city: savedAddress.city,
            area: savedAddress.area,
            notes: current.notes,
          }))
        }
        setSavedAddressStatus("prefilled")
      })
      .catch(() => {
        if (active) setSavedAddressStatus("error")
      })

    return () => {
      active = false
    }
  }, [authSessionId])

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void getCurrentCartSummary()
      .then((cartSummary) => {
        if (!active) return

        setCartResult({
          sessionId: authSessionId,
          retry: cartRetryCount,
          state: { status: "ready", cart: cartSummary },
        })
        publishCartQuantity(cartSummary.totalQuantity)
      })
      .catch((error: unknown) => {
        if (!active) return

        const code = error instanceof ApiClientError ? error.code : undefined
        const message =
          code === "FORBIDDEN"
            ? "Only customer accounts can complete checkout."
            : getErrorMessage(
                error,
                "We couldn't load your cart. Please try again."
              )

        setCartResult({
          sessionId: authSessionId,
          retry: cartRetryCount,
          state: { status: "error", message, code },
        })
      })

    return () => {
      active = false
    }
  }, [authSessionId, cartRetryCount])

  useEffect(() => {
    if (!authSessionId) return

    let active = true
    void loadPendingOrderState().then((state) => {
      if (!active) return

      setPendingResult({
        sessionId: authSessionId,
        retry: pendingRetryCount,
        state,
      })
    })

    return () => {
      active = false
    }
  }, [authSessionId, pendingRetryCount])

  function updateField(field: DeliveryField, value: string) {
    hasEditedDeliveryForm.current = true
    setFormValues((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function getAriaProps(field: DeliveryField) {
    const error = fieldErrors[field]
    return {
      "aria-invalid": Boolean(error),
      "aria-describedby": error
        ? `${deliveryFieldIds[field]}-error`
        : undefined,
    }
  }

  function renderFieldError(field: DeliveryField) {
    const error = fieldErrors[field]
    if (!error) return null
    return (
      <p
        id={`${deliveryFieldIds[field]}-error`}
        className="text-sm text-destructive"
      >
        {error}
      </p>
    )
  }

  async function refreshCartAfterOrder() {
    publishCartQuantity(0)
    try {
      const refreshedCart = await getCurrentCartSummary()
      publishCartQuantity(refreshedCart.totalQuantity)
    } catch {
      // Order creation clears the cart server-side, so the confirmed zero count remains accurate.
      return
    }
  }

  async function beginStripePayment(orderId: string) {
    setPaymentError(null)
    setSubmitStatus("starting_payment")
    savePendingStripeOrder({ orderId })

    try {
      const stripeSession = await createStripeCheckoutSession(orderId)
      savePendingStripeOrder({
        orderId: stripeSession.orderId,
        checkoutSessionId: stripeSession.providerReference,
      })
      window.location.assign(stripeSession.checkoutUrl)
    } catch (error) {
      setPaymentError(
        getErrorMessage(
          error,
          "We couldn't start Stripe Checkout. Please try again."
        )
      )
      setSubmitStatus("idle")
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitStatus !== "idle" || !authSessionId) return

    const errors = validateDeliveryForm(formValues)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      const firstInvalidField =
        requiredDeliveryFields.find((field) => errors[field]) ?? "notes"
      requestAnimationFrame(() => {
        document.getElementById(deliveryFieldIds[firstInvalidField])?.focus()
      })
      return
    }

    setSubmitError(null)
    setPaymentError(null)
    setSubmitStatus("creating_order")

    const trimmedNotes = formValues.notes.trim()
    const deliveryDetails: DeliveryDetails = {
      recipientName: formValues.recipientName.trim(),
      phone: formValues.phone.trim(),
      address: formValues.address.trim(),
      city: formValues.city.trim(),
      area: formValues.area.trim(),
      ...(trimmedNotes ? { notes: trimmedNotes } : {}),
    }

    try {
      const createdOrder = await createOrder({
        deliveryDetails,
        paymentMethod,
      })

      await refreshCartAfterOrder()

      if (paymentMethod === "stripe") {
        savePendingStripeOrder({ orderId: createdOrder.id })
        setPendingResult({
          sessionId: authSessionId,
          retry: pendingRetryCount,
          state: { status: "ready", order: createdOrder },
        })
        await beginStripePayment(createdOrder.id)
        return
      }

      clearPendingStripeOrder()
      setCompletedOrder(createdOrder)
      setSubmitStatus("idle")
    } catch (error) {
      setSubmitError(
        getErrorMessage(error, "We couldn't place your order. Please try again.")
      )
      setSubmitStatus("idle")
    }
  }

  function handleStartNewCheckout() {
    if (!authSessionId) return

    clearPendingStripeOrder()
    setPendingResult({
      sessionId: authSessionId,
      retry: pendingRetryCount,
      state: { status: "none" },
    })
    setPaymentError(null)
    setSubmitError(null)
  }

  const isBusy = submitStatus !== "idle"
  const estimatedTotal = cart
    ? cart.totals.total + DELIVERY_FEE_MINOR_UNITS
    : 0

  return (
    <main className="gb-container flex-1 py-8 sm:py-12">
      <header className="mb-8">
        <p className="gb-eyebrow">Secure checkout</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Checkout
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Confirm your delivery details and choose how you would like to pay.
          Prices, delivery fees, and payment status are confirmed by the
          server.
        </p>
      </header>

      {sessionPending || !session ? (
        sessionPending ? (
          <CheckoutSkeleton />
        ) : (
          <div role="status" className="space-y-3">
            <span className="sr-only">Redirecting to sign in</span>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
        )
      ) : completedOrder ? (
        <div className="space-y-6">
          <Alert>
            <CircleCheck aria-hidden="true" />
            <AlertTitle>Order placed</AlertTitle>
            <AlertDescription>
              Your Cash on Delivery order was created successfully. The server
              reports this order as unpaid until it is marked delivered.
            </AlertDescription>
          </Alert>

          <OrderSummaryCard
            order={completedOrder}
            actions={
              <div className="flex flex-wrap gap-2">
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
            }
          />
        </div>
      ) : pendingState.status === "checking" ? (
        <CheckoutSkeleton />
      ) : pendingState.status === "error" ? (
        <Alert
          variant="destructive"
          className="items-center sm:grid-cols-[auto_1fr_auto]"
        >
          <CircleAlert aria-hidden="true" />
          <div>
            <AlertTitle>Pending payment could not be loaded</AlertTitle>
            <AlertDescription>{pendingState.message}</AlertDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingRetryCount((count) => count + 1)}
            >
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
            {cart && cart.items.length > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={handleStartNewCheckout}
              >
                Checkout current cart
              </Button>
            )}
          </div>
        </Alert>
      ) : pendingState.status === "ready" ? (
        <div className="space-y-6">
          <Alert variant={paymentError ? "destructive" : "default"}>
            {paymentError ? (
              <CircleAlert aria-hidden="true" />
            ) : (
              <CreditCard aria-hidden="true" />
            )}
            <AlertTitle>
              {paymentError
                ? "Stripe Checkout could not be started"
                : "Complete your payment"}
            </AlertTitle>
            <AlertDescription>
              {paymentError
                ? `${paymentError} Your order was created and saved; retry payment without placing a new order.`
                : "Your order has been created and its items are reserved. Continue to Stripe to complete payment."}
            </AlertDescription>
          </Alert>

          <OrderSummaryCard
            order={pendingState.order}
            actions={
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void beginStripePayment(pendingState.order.id)}
                >
                  {submitStatus === "starting_payment" ? (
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
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => setPendingRetryCount((count) => count + 1)}
                >
                  <RefreshCw aria-hidden="true" />
                  Refresh status
                </Button>
                <Button
                  render={<Link href="/shop" />}
                  nativeButton={false}
                  variant="outline"
                >
                  Continue shopping
                </Button>
              </div>
            }
          />

          {cart && cart.items.length > 0 && (
            <Card size="sm">
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  You also have items in your cart from a new shopping session.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={handleStartNewCheckout}
                >
                  Checkout current cart instead
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      ) : cartState.status === "loading" ? (
        <CheckoutSkeleton />
      ) : cartState.status === "error" ? (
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
              onClick={() => setCartRetryCount((count) => count + 1)}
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
      ) : cart && cart.items.length === 0 ? (
        <Empty className="min-h-72 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingCart aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Your cart is empty</EmptyTitle>
            <EmptyDescription>
              Add groceries to your basket before continuing to checkout.
            </EmptyDescription>
          </EmptyHeader>
          <Button render={<Link href="/shop" />} nativeButton={false}>
            Browse the shop
          </Button>
        </Empty>
      ) : (
        cart && (
          <form
            noValidate
            onSubmit={(event) => void handleSubmit(event)}
            className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start"
          >
            <div className="space-y-6">
              {submitError && (
                <Alert
                  variant="destructive"
                  className="items-center sm:grid-cols-[auto_1fr_auto]"
                >
                  <CircleAlert aria-hidden="true" />
                  <div>
                    <AlertTitle>Order could not be placed</AlertTitle>
                    <AlertDescription>{submitError}</AlertDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSubmitError(null)}
                  >
                    Dismiss
                  </Button>
                </Alert>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="text-xl">Delivery details</CardTitle>
                  <CardDescription>
                    {savedAddressStatus === "loading"
                      ? "Loading your saved delivery address. You can enter delivery details manually in the meantime."
                      : savedAddressStatus === "prefilled"
                        ? "Your saved delivery address is prefilled below. You can edit any field for this order."
                        : savedAddressStatus === "error"
                          ? "Your saved delivery address could not be loaded. Enter delivery details manually."
                          : "Enter the recipient and address for this delivery. All fields except notes are required."}{" "}
                    You can update your saved address from your{" "}
                    <Link
                      href="/profile"
                      className="rounded-sm underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      profile
                    </Link>
                    .
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor={deliveryFieldIds.recipientName}>
                      Recipient name
                    </Label>
                    <Input
                      id={deliveryFieldIds.recipientName}
                      name="recipientName"
                      autoComplete="name"
                      required
                      maxLength={deliveryLimits.recipientName}
                      disabled={isBusy}
                      value={formValues.recipientName}
                      onChange={(event) =>
                        updateField("recipientName", event.currentTarget.value)
                      }
                      {...getAriaProps("recipientName")}
                    />
                    {renderFieldError("recipientName")}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={deliveryFieldIds.phone}>
                      Contact number
                    </Label>
                    <Input
                      id={deliveryFieldIds.phone}
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      maxLength={deliveryLimits.phone}
                      disabled={isBusy}
                      value={formValues.phone}
                      onChange={(event) =>
                        updateField("phone", event.currentTarget.value)
                      }
                      {...getAriaProps("phone")}
                    />
                    {renderFieldError("phone")}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={deliveryFieldIds.address}>
                      Delivery address
                    </Label>
                    <Textarea
                      id={deliveryFieldIds.address}
                      name="address"
                      autoComplete="street-address"
                      required
                      maxLength={deliveryLimits.address}
                      disabled={isBusy}
                      value={formValues.address}
                      onChange={(event) =>
                        updateField("address", event.currentTarget.value)
                      }
                      {...getAriaProps("address")}
                    />
                    {renderFieldError("address")}
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor={deliveryFieldIds.city}>City</Label>
                      <Input
                        id={deliveryFieldIds.city}
                        name="city"
                        autoComplete="address-level2"
                        required
                        maxLength={deliveryLimits.city}
                        disabled={isBusy}
                        value={formValues.city}
                        onChange={(event) =>
                          updateField("city", event.currentTarget.value)
                        }
                        {...getAriaProps("city")}
                      />
                      {renderFieldError("city")}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={deliveryFieldIds.area}>Area</Label>
                      <Input
                        id={deliveryFieldIds.area}
                        name="area"
                        autoComplete="address-level3"
                        required
                        maxLength={deliveryLimits.area}
                        disabled={isBusy}
                        value={formValues.area}
                        onChange={(event) =>
                          updateField("area", event.currentTarget.value)
                        }
                        {...getAriaProps("area")}
                      />
                      {renderFieldError("area")}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={deliveryFieldIds.notes}>
                      Delivery notes{" "}
                      <span className="text-muted-foreground">
                        (optional)
                      </span>
                    </Label>
                    <Textarea
                      id={deliveryFieldIds.notes}
                      name="notes"
                      maxLength={deliveryLimits.notes}
                      disabled={isBusy}
                      value={formValues.notes}
                      onChange={(event) =>
                        updateField("notes", event.currentTarget.value)
                      }
                      {...getAriaProps("notes")}
                    />
                    {renderFieldError("notes")}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-xl">Payment method</CardTitle>
                  <CardDescription>
                    Choose Stripe online payment or pay in cash when your order
                    arrives.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <fieldset className="space-y-3">
                    <legend className="sr-only">Payment method</legend>
                    <RadioGroup
                      value={paymentMethod}
                      onValueChange={(value) => {
                        if (
                          value === "stripe" ||
                          value === "cash_on_delivery"
                        ) {
                          setPaymentMethod(value)
                        }
                      }}
                      disabled={isBusy}
                      aria-label="Payment method"
                    >
                      <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
                        <RadioGroupItem
                          id="checkout-payment-stripe"
                          value="stripe"
                          aria-labelledby="checkout-payment-stripe-label"
                          aria-describedby="checkout-payment-stripe-description"
                        />
                        <div className="space-y-1">
                          <Label
                            id="checkout-payment-stripe-label"
                            htmlFor="checkout-payment-stripe"
                            className="cursor-pointer"
                          >
                            <CreditCard
                              aria-hidden="true"
                              className="size-4 text-primary"
                            />
                            Pay online with Stripe
                          </Label>
                          <p
                            id="checkout-payment-stripe-description"
                            className="text-sm text-muted-foreground"
                          >
                            You will be redirected to Stripe&apos;s secure
                            hosted checkout. Payment is confirmed by the
                            server after the provider reports it.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
                        <RadioGroupItem
                          id="checkout-payment-cod"
                          value="cash_on_delivery"
                          aria-labelledby="checkout-payment-cod-label"
                          aria-describedby="checkout-payment-cod-description"
                        />
                        <div className="space-y-1">
                          <Label
                            id="checkout-payment-cod-label"
                            htmlFor="checkout-payment-cod"
                            className="cursor-pointer"
                          >
                            <Banknote
                              aria-hidden="true"
                              className="size-4 text-primary"
                            />
                            Cash on Delivery
                          </Label>
                          <p
                            id="checkout-payment-cod-description"
                            className="text-sm text-muted-foreground"
                          >
                            Pay in cash when your order is delivered. The order
                            remains unpaid until it is marked delivered.
                          </p>
                        </div>
                      </div>
                    </RadioGroup>
                  </fieldset>
                </CardContent>
              </Card>
            </div>

            <aside
              aria-label="Order summary"
              className="lg:sticky lg:top-24"
            >
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Order summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  <ul className="space-y-3">
                    {cart.items.map((item) => (
                      <li
                        key={item.productId}
                        className="flex items-start justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium">
                            <Link
                              href={`/shop/${item.productId}`}
                              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {item.name}
                            </Link>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.quantity} × {item.unit}
                          </p>
                        </div>
                        <p className="shrink-0 font-medium">
                          {formatPrice(item.lineTotal)}
                        </p>
                      </li>
                    ))}
                  </ul>

                  <dl className="space-y-3 border-t border-border pt-4 text-sm">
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
                    <div className="flex items-center justify-between gap-3">
                      <dt className="flex items-center gap-1.5 text-muted-foreground">
                        <Truck aria-hidden="true" className="size-4 shrink-0" />
                        Delivery fee
                      </dt>
                      <dd className="font-medium">
                        {formatPrice(DELIVERY_FEE_MINOR_UNITS)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-base font-semibold">
                      <dt>Estimated total</dt>
                      <dd>{formatPrice(estimatedTotal)}</dd>
                    </div>
                  </dl>

                  <p className="text-xs text-muted-foreground">
                    Final item prices, discounts, delivery fee, and totals are
                    confirmed by the server when your order is placed.
                  </p>

                  <div className="space-y-2">
                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={isBusy}
                    >
                      {submitStatus === "creating_order" ? (
                        <>
                          <Spinner aria-hidden="true" />
                          Placing order…
                        </>
                      ) : submitStatus === "starting_payment" ? (
                        <>
                          <Spinner aria-hidden="true" />
                          Opening Stripe Checkout…
                        </>
                      ) : paymentMethod === "stripe" ? (
                        <>
                          <CreditCard aria-hidden="true" />
                          Continue to payment
                        </>
                      ) : (
                        <>
                          <PackageOpen aria-hidden="true" />
                          Place Cash on Delivery order
                        </>
                      )}
                    </Button>
                    <Button
                      render={<Link href="/cart" />}
                      nativeButton={false}
                      variant="outline"
                      className="w-full"
                    >
                      Back to cart
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </form>
        )
      )}
    </main>
  )
}
