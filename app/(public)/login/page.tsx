import type { Metadata } from "next"

import { AuthForm } from "@/components/auth/auth-form"

export const metadata: Metadata = {
  title: "Sign in | GreenBasket",
}

export default function LoginPage() {
  return <AuthForm mode="login" />
}
