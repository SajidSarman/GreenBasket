"use client"

import { useState } from "react"
import Link from "next/link"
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
    <Card aria-hidden="true" className="h-full [--card-spacing:0px]">
      <Skeleton className="mx-2 mt-2 aspect-[4/3] rounded-lg" />
      <CardHeader className="mt-4 gap-3 px-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-6 w-3/4" />
      </CardHeader>
      <CardContent className="mt-2 flex flex-1 flex-col px-5 pb-4">
        <Skeleton className="h-4 w-2/3" />
        <div className="mt-4 space-y-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="mt-4 h-5 w-28" />
      </CardContent>
      <CardFooter className="mt-auto px-5 pt-0 pb-5">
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
      const updatedCart = await getCurrentCartSummary()
      publishCartQuantity(updatedCart.totalQuantity)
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
    <Card className="h-full [--card-spacing:0px] transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none">
      <div className="mx-2 mt-2 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-muted text-primary">
        <Link
          href={`/shop/${product.id}`}
          aria-label={`View details for ${product.name}`}
          className="flex size-full items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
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
        </Link>
      </div>
      <CardHeader className="mt-4 gap-3 px-5">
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
        <CardTitle className="line-clamp-1 text-lg font-semibold">
          <Link
            href={`/shop/${product.id}`}
            className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {product.name}
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="mt-2 flex flex-1 flex-col px-5 pb-4">
        <p className="line-clamp-1 text-sm text-muted-foreground">
          {product.description}
        </p>
        <div className="mt-4 space-y-1.5 text-sm">
          <p className="flex items-center gap-2 text-foreground">
            <Tag aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>{product.categoryName}</span>
          </p>
          <p className="flex items-center gap-2 text-muted-foreground">
            <Store aria-hidden="true" className="size-4" />
            <span className="truncate">{product.storeName}</span>
          </p>
        </div>
        <div className="mt-4 flex items-baseline gap-x-2 whitespace-nowrap">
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
        className={
          showDetails
            ? "mt-auto grid grid-cols-2 gap-2 px-5 pt-0 pb-5"
            : "mt-auto flex px-5 pt-0 pb-5"
        }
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
          <Button
            render={<Link href={`/shop/${product.id}`} />}
            nativeButton={false}
            variant="outline"
            className="w-full"
          >
            View Details
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
