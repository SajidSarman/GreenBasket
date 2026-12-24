"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  BadgePercent,
  PackageOpen,
  ShoppingBasket,
  Store,
  Tag,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import {
  getCurrentCartSummary,
  publishCartQuantity,
  setCartItemQuantity,
} from "@/lib/api/cart"
import type { Product } from "@/lib/api/products"
import { formatPrice } from "@/lib/format-price"

type ProductCardProps = {
  product: Product
  session: { user: { id: string } } | null
  sessionPending: boolean
  showDetails?: boolean
  loginRedirect?: string
}

export function ProductCardSkeleton() {
  return (
    <Card aria-hidden="true" className="h-full">
      <Skeleton className="mx-5 mt-5 aspect-[4/3] rounded-xl" />
      <CardHeader>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-6 w-3/4" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-5 w-28" />
      </CardContent>
      <CardFooter>
        <Skeleton className="h-10 w-full" />
      </CardFooter>
    </Card>
  )
}

export function ProductCard({
  product,
  session,
  sessionPending,
  showDetails = false,
  loginRedirect = "/",
}: ProductCardProps) {
  const router = useRouter()
  const [isAdding, setIsAdding] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const isAvailable = product.stock > 0
  const hasDiscount =
    product.discountPrice !== undefined && product.discountPrice !== null

  async function handleAddToCart() {
    if (sessionPending) return
    if (!session) {
      router.push(`/login?callbackURL=${encodeURIComponent(loginRedirect)}`)
      return
    }

    setIsAdding(true)
    try {
      const cart = await getCurrentCartSummary()
      const currentQuantity =
        cart.items.find((item) => item.productId === product.id)?.quantity ?? 0
      const nextQuantity = currentQuantity + 1

      if (nextQuantity > product.stock) {
        toast.add({
          title: "Stock limit reached",
          description: `Only ${product.stock} ${product.unit} available.`,
          type: "error",
          priority: "high",
        })
        return
      }

      await setCartItemQuantity(product.id, nextQuantity)
      publishCartQuantity(cart.totalQuantity + 1)
      toast.add({
        title: "Added to your cart",
        description: `${product.name} is in your cart.`,
        type: "success",
      })
    } catch (error) {
      toast.add({
        title: "Could not add this product",
        description:
          error instanceof Error
            ? error.message
            : "Please try again in a moment.",
        type: "error",
        priority: "high",
      })
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <Card className="h-full transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none">
      <div className="mx-5 mt-5 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-muted text-primary">
        {!imageFailed ? (
          /* eslint-disable-next-line @next/next/no-img-element -- Product images use backend-provided dynamic hosts; avoid enabling an unrestricted Next image host pattern. */
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="size-full object-cover"
          />
        ) : (
          <span aria-hidden="true">
            {hasDiscount ? (
              <BadgePercent className="size-14" strokeWidth={1.3} />
            ) : (
              <PackageOpen className="size-14" strokeWidth={1.3} />
            )}
          </span>
        )}
      </div>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={isAvailable ? "secondary" : "outline"}>
            {isAvailable ? "In stock" : "Out of stock"}
          </Badge>
          {hasDiscount && (
            <Badge variant="destructive">
              <Tag aria-hidden="true" />
              Offer
            </Badge>
          )}
        </div>
        <CardTitle className="line-clamp-2 min-h-12 text-lg font-semibold">
          {product.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
          {product.description}
        </p>
        <div className="space-y-1 text-sm">
          <p className="flex items-center gap-2 text-foreground">
            <Tag aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>{product.categoryName}</span>
          </p>
          <p className="flex items-center gap-2 text-muted-foreground">
            <Store aria-hidden="true" className="size-4" />
            <span className="truncate">{product.storeName}</span>
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-1 pt-2">
          <span className="text-lg font-semibold">
            {formatPrice(product.discountPrice ?? product.price)}
          </span>
          {hasDiscount && (
            <span className="text-sm text-muted-foreground line-through">
              {formatPrice(product.price)}
            </span>
          )}
          <span className="text-sm text-muted-foreground">
            / {product.unit}
          </span>
        </div>
      </CardContent>
      <CardFooter
        className={showDetails ? "grid grid-cols-2 gap-2 pt-0" : "flex pt-0"}
      >
        <Button
          type="button"
          className="w-full"
          disabled={!isAvailable || isAdding || sessionPending}
          onClick={() => void handleAddToCart()}
        >
          <ShoppingBasket aria-hidden="true" />
          {!isAvailable ? "Out of stock" : isAdding ? "Adding…" : "Add to cart"}
        </Button>
        {showDetails && (
          <Dialog>
            <DialogTrigger
              render={
                <Button type="button" variant="outline" className="w-full" />
              }
            >
              View Details
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{product.name}</DialogTitle>
                <DialogDescription>{product.description}</DialogDescription>
              </DialogHeader>
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted-foreground">Store</dt>
                  <dd className="mt-1 font-medium">{product.storeName}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Category</dt>
                  <dd className="mt-1 font-medium">{product.categoryName}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Unit</dt>
                  <dd className="mt-1 font-medium">{product.unit}</dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">
                    Availability
                  </dt>
                  <dd className="mt-1 font-medium">
                    {isAvailable
                      ? `${product.stock} ${product.unit} in stock`
                      : "Out of stock"}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted-foreground">Price</dt>
                  <dd className="mt-1 font-medium">
                    {formatPrice(product.discountPrice ?? product.price)}
                    {hasDiscount && (
                      <span className="ml-2 text-sm text-muted-foreground line-through">
                        {formatPrice(product.price)}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
              <DialogFooter showCloseButton />
            </DialogContent>
          </Dialog>
        )}
      </CardFooter>
    </Card>
  )
}
