import type { Metadata } from "next"

import { ProfilePage } from "@/components/profile/profile-page"
import { requireServerSession } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Profile | GreenBasket",
}

export default async function ProfileRoute() {
  await requireServerSession("/profile")

  return <ProfilePage />
}
