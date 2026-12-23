import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { getSafeRedirectPath } from "@/lib/auth-redirect"
import { auth } from "@/lib/auth"

export async function getServerSession() {
  return auth.api.getSession({ headers: await headers() })
}

export async function requireServerSession(callbackURL: string) {
  const session = await getServerSession()
  if (!session) {
    const safeCallbackURL = getSafeRedirectPath(callbackURL)
    redirect(`/login?callbackURL=${encodeURIComponent(safeCallbackURL)}`)
  }

  return session
}
