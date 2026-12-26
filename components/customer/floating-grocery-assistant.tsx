"use client"

import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { Sparkles, X } from "lucide-react"

import { GroceryAssistant } from "@/components/customer/grocery-assistant"
import { Button } from "@/components/ui/button"
import { getCurrentUserProfile, type UserRole } from "@/lib/api/users"
import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { authClient } from "@/lib/auth-client"

type ProfileRoleState = {
  sessionId: string
  role: UserRole | null
}

const authRoutes = new Set([
  "/login",
  "/register",
  "/register/complete",
  "/forgot-password",
  "/reset-password",
])

function isHiddenRoute(pathname: string) {
  return (
    pathname === "/customer/assistant" ||
    pathname.startsWith("/customer/assistant/")
  )
}

export function FloatingGroceryAssistant() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, isPending: sessionPending } = authClient.useSession()
  const sessionId = session?.session.id
  const [isOpen, setIsOpen] = useState(false)
  const [profileRoleState, setProfileRoleState] =
    useState<ProfileRoleState | null>(null)
  const launcherRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!sessionId) return

    let cancelled = false
    void getCurrentUserProfile()
      .then((profile) => {
        if (!cancelled) {
          setProfileRoleState({ sessionId, role: profile.role })
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProfileRoleState({ sessionId, role: null })
        }
      })

    return () => {
      cancelled = true
    }
  }, [sessionId])

  const currentRoleState =
    profileRoleState?.sessionId === sessionId ? profileRoleState : null
  const isSignedIn = Boolean(sessionId)
  const isCustomer = isSignedIn && currentRoleState?.role === "customer"
  const isVisible = !isHiddenRoute(pathname) && !sessionPending

  const closeAssistant = useCallback(() => {
    setIsOpen(false)
    window.requestAnimationFrame(() => launcherRef.current?.focus())
  }, [])

  useEffect(() => {
    if (!isOpen) return

    panelRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault()
        closeAssistant()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [closeAssistant, isOpen])

  if (!isVisible) return null

  function handleLauncherClick() {
    if (!isSignedIn) {
      if (authRoutes.has(pathname)) {
        router.push("/login")
        return
      }

      const callbackURL = getSafeRedirectPath(
        `${window.location.pathname}${window.location.search}${window.location.hash}`
      )
      router.push(`/login?callbackURL=${encodeURIComponent(callbackURL)}`)
      return
    }

    if (isOpen) {
      closeAssistant()
      return
    }

    setIsOpen(true)
  }

  return (
    <>
      {!isOpen && (
        <button
          ref={launcherRef}
          type="button"
          aria-label="Grocery Assistant"
          aria-haspopup="dialog"
          aria-controls="floating-grocery-assistant"
          onClick={handleLauncherClick}
          className="gb-assistant-launcher"
        >
          <Sparkles aria-hidden="true" className="gb-assistant-launcher-icon" />
          <span className="gb-assistant-launcher-label">Grocery Assistant</span>
        </button>
      )}

      {isOpen && (
        <div
          ref={panelRef}
          id="floating-grocery-assistant"
          role="dialog"
          aria-labelledby="floating-grocery-assistant-title"
          tabIndex={-1}
          className="gb-assistant-panel"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2
                id="floating-grocery-assistant-title"
                className="flex items-center gap-2 font-heading text-base font-semibold"
              >
                <Sparkles aria-hidden="true" className="size-4 text-primary" />
                Grocery assistant
              </h2>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {isCustomer
                  ? "Ask about products, prices, and meal ideas"
                  : "Customer accounts only"}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close grocery assistant"
              onClick={closeAssistant}
            >
              <X aria-hidden="true" />
            </Button>
          </header>

          {isCustomer ? (
            <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
              <GroceryAssistant variant="panel" />
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 items-center justify-center p-6">
              <p className="max-w-xs text-center text-sm text-muted-foreground">
                The grocery assistant is available for customer accounts.
              </p>
            </div>
          )}
        </div>
      )}
    </>
  )
}
