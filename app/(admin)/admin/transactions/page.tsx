import type { Metadata } from "next"

import { AdminTransactionsPage } from "@/components/admin/admin-transactions-page"

export const metadata: Metadata = {
  title: "Transactions | GreenBasket",
}

export default function AdminTransactionsRoutePage() {
  return <AdminTransactionsPage />
}
