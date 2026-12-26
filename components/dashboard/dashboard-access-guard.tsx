"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ApiClientError } from "@/lib/api/client"
import {
  getCurrentUserProfile,
  type UserProfile,
  type UserRole,
} from "@/lib/api/users"
import { authClient } from "@/lib/auth-client"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { dashboardPaths } from "@/lib/dashboard-routes"

type ProfileState =
  | { sessionId: string; status: "ready"; profile: UserProfile }
  | { sessionId: string; status: "error" }

const roleLabels: Record<UserRole, string> = {
  customer: "Customer",
  manager: "Store manager",
  admin: "Administrator",
}

const dashboardNavItems: Record<
  UserRole,
  Array<{ href: string; label: string; exact?: boolean }>
> = {
  customer: [
    { href: "/customer/dashboard", label: "Overview", exact: true },
    { href: "/customer/orders", label: "My orders" },
    { href: "/customer/assistant", label: "Grocery assistant" },
    { href: "/profile", label: "Profile" },
  ],
  manager: [
    { href: "/manager/dashboard", label: "Overview", exact: true },
    { href: "/manager/products", label: "Products" },
    { href: "/manager/orders", label: "Orders" },
    { href: "/profile", label: "Profile" },
  ],
  admin: [
    { href: "/admin/dashboard", label: "Overview", exact: true },
    { href: "/admin/managers", label: "Managers" },
    { href: "/admin/stores", label: "Stores" },
    { href: "/admin/categories", label: "Categories" },
    { href: "/admin/orders", label: "Orders" },
    { href: "/admin/transactions", label: "Transactions" },
    { href: "/profile", label: "Profile" },
  ],
}

function AccessState({
  title,
  description,
  onRetry,
}: {
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <main className="gb-section flex flex-1 items-center py-10 sm:py-16">
      <section className="gb-container flex w-full justify-center">
        <Card className="w-full max-w-xl">
          <CardHeader>
            <CardTitle className="text-2xl">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {onRetry && (
                <Button type="button" onClick={onRetry}>
                  Try again
                </Button>
              )}
              <Button
                render={<Link href="/" />}
                nativeButton={false}
                variant="outline"
              >
                Return home
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}

function DashboardLoading() {
  return (
    <main
      className="gb-section flex flex-1 items-center py-10 sm:py-16"
      aria-busy="true"
    >
      <section className="gb-container w-full">
        <div role="status" className="max-w-xl space-y-3">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
          <div className="h-4 w-full max-w-md animate-pulse rounded bg-muted motion-reduce:animate-none" />
          <span className="sr-only">Verifying dashboard access</span>
        </div>
      </section>
    </main>
  )
}

function DashboardFrame({
  role,
  children,
}: {
  role: UserRole
  children: ReactNode
}) {
  const pathname = usePathname()

  return (
    <main className="gb-section flex-1 py-8 sm:py-12">
      <div className="gb-container">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="gb-eyebrow">{roleLabels[role]} workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {roleLabels[role]} dashboard
            </h1>
          </div>
          <nav
            aria-label={`${roleLabels[role]} dashboard navigation`}
            className="flex flex-wrap gap-2"
          >
            {dashboardNavItems[role].map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "inline-flex rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      : "inline-flex rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  }
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
        </header>
        <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-8">
          {children}
        </div>
      </div>
    </main>
  )
}

export function DashboardAccessGuard({
  expectedRole,
  callbackURL,
  children,
}: {
  expectedRole: UserRole
  callbackURL: string
  children: ReactNode
}) {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const sessionId = session?.session.id
  const [profileState, setProfileState] = useState<ProfileState | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const safeCallbackURL = getSafeRedirectPath(callbackURL)
  const loginURL = `/login?callbackURL=${encodeURIComponent(safeCallbackURL)}`

  useEffect(() => {
    if (sessionPending) return

    if (!sessionId) {
      router.replace(loginURL)
      return
    }

    let active = true
    void getCurrentUserProfile()
      .then((profile) => {
        if (active) setProfileState({ sessionId, status: "ready", profile })
      })
      .catch((error: unknown) => {
        if (!active) return

        if (
          error instanceof ApiClientError &&
          error.code === "USER_NOT_REGISTERED"
        ) {
          router.replace(
            `/register/complete?callbackURL=${encodeURIComponent(safeCallbackURL)}`
          )
          return
        }

        setProfileState({ sessionId, status: "error" })
      })

    return () => {
      active = false
    }
  }, [loginURL, retryCount, router, safeCallbackURL, sessionId, sessionPending])

  const currentState =
    profileState?.sessionId === sessionId ? profileState : null

  useEffect(() => {
    if (
      !sessionPending &&
      currentState?.status === "ready" &&
      currentState.profile.role !== expectedRole
    ) {
      router.replace(dashboardPaths[currentState.profile.role])
    }
  }, [currentState, expectedRole, router, sessionPending])

  if (sessionPending || !sessionId || !currentState) {
    return <DashboardLoading />
  }

  if (currentState.status === "error") {
    return (
      <AccessState
        title="Dashboard access could not be verified"
        description="We couldn't load your GreenBasket account role and status. Dashboard content stays hidden until access can be verified."
        onRetry={() => {
          setProfileState(null)
          setRetryCount((count) => count + 1)
        }}
      />
    )
  }

  const profile = currentState.profile

  if (profile.role !== expectedRole) {
    return (
      <AccessState
        title="Opening your dashboard"
        description={`Your account is registered as ${roleLabels[profile.role].toLowerCase()}.`}
      />
    )
  }

  if (profile.status !== "active") {
    const isPendingManager =
      profile.role === "manager" && profile.status === "pending"
    const isDisabledManager =
      profile.role === "manager" && profile.status === "disabled"

    return (
      <AccessState
        title={
          isPendingManager
            ? "Manager approval pending"
            : isDisabledManager
              ? "Manager account disabled"
              : "Account access unavailable"
        }
        description={
          isPendingManager
            ? "Your manager application is under review. Store-management tools remain unavailable until an administrator approves your account."
            : isDisabledManager
              ? "This manager account is disabled, so store-management tools are unavailable."
              : "This account is not active, so dashboard access is unavailable."
        }
      />
    )
  }

  return <DashboardFrame role={expectedRole}>{children}</DashboardFrame>
}
