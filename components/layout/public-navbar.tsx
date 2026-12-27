"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import {
  ChevronDown,
  CircleUserRound,
  LogOut,
  Menu,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Sprout,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { ThemeToggle } from "@/components/theme-toggle"
import { authClient } from "@/lib/auth-client"
import { ApiClientError } from "@/lib/api/client"
import {
  CART_UPDATED_EVENT,
  getCurrentCartSummary,
} from "@/lib/api/cart"
import {
  getCurrentUserProfile,
  type UserProfile,
  type UserRole,
} from "@/lib/api/users"
import { dashboardPaths } from "@/lib/dashboard-routes"
import { getSafeRedirectPath } from "@/lib/auth-redirect"

type UserProfileState =
  | { sessionId: string; status: "ready"; profile: UserProfile }
  | { sessionId: string; status: "error" }

type CartCountState =
  | { sessionId: string; status: "ready"; count: number }
  | { sessionId: string; status: "error" }

const dashboardLabels: Record<UserRole, string> = {
  customer: "Customer dashboard",
  manager: "Manager dashboard",
  admin: "Admin dashboard",
}

function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === href : pathname.startsWith(href)
}

function NavLink({
  href,
  pathname,
  onClick,
  children,
}: {
  href: string
  pathname: string
  onClick?: () => void
  children: React.ReactNode
}) {
  const isActive = isActivePath(pathname, href)

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      onClick={onClick}
      className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  )
}

function CartLink({
  cartCount,
  countUnavailable,
}: {
  cartCount: number
  countUnavailable: boolean
}) {
  return (
    <Link
      href="/cart"
      aria-label={
        countUnavailable
          ? "Cart, item count unavailable"
          : `Cart${cartCount > 0 ? `, ${cartCount} items` : ""}`
      }
      className="relative inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ShoppingCart aria-hidden="true" className="size-5" />
      {cartCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] leading-5 font-semibold text-primary-foreground"
        >
          {cartCount}
        </span>
      )}
    </Link>
  )
}

function NavbarSearch({
  onSearch,
  onComplete,
}: {
  onSearch: (query: string) => void
  onComplete?: () => void
}) {
  const searchParams = useSearchParams()
  const query = searchParams.get("q") ?? ""

  return (
    <NavbarSearchForm
      key={query}
      initialQuery={query}
      onSearch={onSearch}
      onComplete={onComplete}
    />
  )
}

function NavbarSearchForm({
  initialQuery,
  onSearch,
  onComplete,
}: {
  initialQuery: string
  onSearch: (query: string) => void
  onComplete?: () => void
}) {
  const [query, setQuery] = useState(initialQuery)

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedQuery = query.trim().slice(0, 100)
    setQuery(trimmedQuery)
    onSearch(trimmedQuery)
    onComplete?.()
  }

  return (
    <form
      role="search"
      aria-label="Search products"
      onSubmit={submitSearch}
      className="relative w-full"
    >
      <Input
        type="search"
        name="q"
        maxLength={100}
        aria-label="Search products"
        placeholder="Search products"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="pr-10"
      />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        aria-label="Search"
        className="absolute top-1/2 right-1 size-8 -translate-y-1/2"
      >
        <Search aria-hidden="true" className="size-4" />
      </Button>
    </form>
  )
}

function getUpdatedCartQuantity(event: Event): number | null {
  if (!(event instanceof CustomEvent)) return null

  const detail: unknown = event.detail
  if (
    typeof detail !== "object" ||
    detail === null ||
    !("totalQuantity" in detail) ||
    typeof detail.totalQuantity !== "number" ||
    !Number.isSafeInteger(detail.totalQuantity) ||
    detail.totalQuantity < 0
  ) {
    return null
  }

  return detail.totalQuantity
}

export function PublicNavbar() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const sessionId = session?.session.id
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [userProfileState, setUserProfileState] =
    useState<UserProfileState | null>(null)
  const [cartCountState, setCartCountState] = useState<CartCountState | null>(
    null
  )

  useEffect(() => {
    if (
      !sessionId ||
      pathname === "/login" ||
      pathname === "/register" ||
      pathname === "/register/complete"
    ) {
      return
    }

    let cancelled = false
    void getCurrentUserProfile()
      .then((profile) => {
        if (!cancelled) {
          setUserProfileState({ sessionId, status: "ready", profile })
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          if (
            error instanceof ApiClientError &&
            error.code === "USER_NOT_REGISTERED"
          ) {
            const callbackURL = getSafeRedirectPath(pathname)
            router.replace(
              `/register/complete?callbackURL=${encodeURIComponent(callbackURL)}`
            )
            return
          }

          setUserProfileState({ sessionId, status: "error" })
        }
      })

    return () => {
      cancelled = true
    }
  }, [pathname, router, sessionId])

  const currentProfileState =
    userProfileState?.sessionId === sessionId ? userProfileState : null
  const profile =
    currentProfileState?.status === "ready"
      ? currentProfileState.profile
      : null
  const role = profile?.role ?? null
  const profileError = currentProfileState?.status === "error"
  const dashboardHref = role ? dashboardPaths[role] : null
  const dashboardLabel = profile
    ? profile.status === "active"
      ? dashboardLabels[profile.role]
      : profile.role === "manager" && profile.status === "pending"
        ? "Manager approval status"
        : "Account status"
    : "Dashboard"
  const currentCartState =
    cartCountState?.sessionId === sessionId ? cartCountState : null
  const currentCartCount =
    currentCartState?.status === "ready" ? currentCartState.count : 0
  const cartCountUnavailable = currentCartState?.status === "error"
  const closeMobileMenu = () => setMobileMenuOpen(false)

  function handleProductSearch(searchTerm: string) {
    const query = searchTerm.trim().slice(0, 100)
    router.push(query ? `/shop?q=${encodeURIComponent(query)}` : "/shop")
  }

  useEffect(() => {
    if (!sessionId || role !== "customer") return

    let cancelled = false
    void getCurrentCartSummary()
      .then((cart) => {
        if (!cancelled) {
          setCartCountState({
            sessionId,
            status: "ready",
            count: cart.totalQuantity,
          })
        }
      })
      .catch(() => {
        if (!cancelled) setCartCountState({ sessionId, status: "error" })
      })

    return () => {
      cancelled = true
    }
  }, [role, sessionId])

  useEffect(() => {
    function handleCartUpdated(event: Event) {
      const updatedQuantity = getUpdatedCartQuantity(event)
      if (!sessionId || role !== "customer" || updatedQuantity === null) return

      setCartCountState({
        sessionId,
        status: "ready",
        count: updatedQuantity,
      })
    }

    window.addEventListener(CART_UPDATED_EVENT, handleCartUpdated)
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, handleCartUpdated)
    }
  }, [role, sessionId])

  async function handleSignOut() {
    setIsSigningOut(true)
    setSignOutError(null)

    try {
      const { error } = await authClient.signOut()
      if (error) {
        setSignOutError(
          error.message || "Unable to sign out. Please try again."
        )
      }
    } catch (error) {
      setSignOutError(
        error instanceof Error ? error.message : "Unable to sign out. Please try again."
      )
    } finally {
      setIsSigningOut(false)
    }
  }

  const accountActions = isPending ? (
    <span role="status" className="sr-only">
      Checking account status
    </span>
  ) : session ? (
    <>
      {dashboardHref && (
        <Link
          href={dashboardHref}
          className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {dashboardLabel}
        </Link>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Open profile menu"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CircleUserRound aria-hidden="true" className="size-5" />
          <span className="max-w-32 truncate">{session.user.name || "Account"}</span>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="block truncate font-medium text-foreground">
                {session.user.name || "Your account"}
              </span>
              <span className="mt-1 block truncate text-muted-foreground">
                {session.user.email}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link href="/profile" />}>
            <CircleUserRound aria-hidden="true" />
            Profile
          </DropdownMenuItem>
          {dashboardHref && (
            <DropdownMenuItem render={<Link href={dashboardHref} />}>
              <ShoppingBasket aria-hidden="true" />
              {dashboardLabel}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={isSigningOut}
            onClick={() => void handleSignOut()}
            variant="destructive"
          >
            <LogOut aria-hidden="true" />
            {isSigningOut ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  ) : (
    <>
      <Link
        href="/login"
        className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Login
      </Link>
      <Button
        render={<Link href="/register" />}
        nativeButton={false}
        size="sm"
      >
        Register
      </Button>
    </>
  )

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur">
        <div className="gb-container flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="GreenBasket home"
            className="inline-flex shrink-0 items-center gap-2 rounded-lg text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"> */}
              <Sprout aria-hidden="true" className="size-5" strokeWidth={2.5} />
            {/* </span> */}
            <span className="font-heading text-lg font-bold tracking-tight sm:text-xl">
              GreenBasket
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            <NavLink href="/" pathname={pathname}>
              Home
            </NavLink>
            <NavLink href="/shop" pathname={pathname}>
              Shop
            </NavLink>
          </nav>

          <div className="hidden max-w-xs min-w-[10rem] flex-1 lg:flex">
            <Suspense
              fallback={<div aria-hidden="true" className="h-10 w-full" />}
            >
              <NavbarSearch onSearch={handleProductSearch} />
            </Suspense>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            {!isPending && session && role === "customer" && (
              <CartLink
                cartCount={currentCartCount}
                countUnavailable={cartCountUnavailable}
              />
            )}
            {accountActions}
          </div>

          <div className="flex items-center gap-1 lg:hidden">
            {!isPending && session && role === "customer" && (
              <CartLink
                cartCount={currentCartCount}
                countUnavailable={cartCountUnavailable}
              />
            )}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Menu aria-hidden="true" className="size-5" />
              </SheetTrigger>
              <SheetContent side="right" className="gap-0">
                <SheetHeader className="border-b border-border pr-16">
                  <SheetTitle className="flex items-center gap-2 text-lg">
                    {/* <Sprout aria-hidden="true" className="size-5 text-primary" /> */}
                    Navigation
                  </SheetTitle>
                  <SheetDescription>
                    Browse the marketplace and manage your account.
                  </SheetDescription>
                </SheetHeader>
                <div className="px-4 pt-4">
                  <Suspense
                    fallback={
                      <div aria-hidden="true" className="h-10 w-full" />
                    }
                  >
                    <NavbarSearch
                      onSearch={handleProductSearch}
                      onComplete={closeMobileMenu}
                    />
                  </Suspense>
                </div>
                <nav
                  aria-label="Mobile navigation"
                  className="flex flex-col gap-1 p-4"
                >
                  <NavLink
                    href="/"
                    pathname={pathname}
                    onClick={closeMobileMenu}
                  >
                    Home
                  </NavLink>
                  <NavLink
                    href="/shop"
                    pathname={pathname}
                    onClick={closeMobileMenu}
                  >
                    Shop
                  </NavLink>
                  {!isPending &&
                    (session ? (
                      <>
                        {dashboardHref && (
                          <NavLink
                            href={dashboardHref}
                            pathname={pathname}
                            onClick={closeMobileMenu}
                          >
                            {dashboardLabel}
                          </NavLink>
                        )}
                        <NavLink
                          href="/profile"
                          pathname={pathname}
                          onClick={closeMobileMenu}
                        >
                          Profile
                        </NavLink>
                        <Button
                          variant="ghost"
                          disabled={isSigningOut}
                          onClick={() => void handleSignOut()}
                          className="justify-start"
                        >
                          <LogOut aria-hidden="true" />
                          {isSigningOut ? "Signing out…" : "Sign out"}
                        </Button>
                      </>
                    ) : (
                      <>
                        <NavLink
                          href="/login"
                          pathname={pathname}
                          onClick={closeMobileMenu}
                        >
                          Login
                        </NavLink>
                        <NavLink
                          href="/register"
                          pathname={pathname}
                          onClick={closeMobileMenu}
                        >
                          Register
                        </NavLink>
                      </>
                    ))}
                </nav>
                {isPending && (
                  <span role="status" className="sr-only">
                    Checking account status
                  </span>
                )}
                <div className="mt-auto flex shrink-0 justify-end px-4 pt-2 pb-4">
                  <ThemeToggle />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      {(signOutError || profileError || cartCountUnavailable) && (
        <div className="gb-container space-y-1 py-2 text-sm text-destructive">
          {signOutError && <p role="alert">{signOutError}</p>}
          {profileError && (
            <p role="alert">
              Your account role and status could not be loaded. Dashboard
              access is temporarily unavailable.
            </p>
          )}
          {cartCountUnavailable && (
            <p role="alert">Your basket count could not be loaded.</p>
          )}
        </div>
      )}
    </>
  )
}
