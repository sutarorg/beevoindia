import type { Metadata } from "next";
import { DashboardOverview } from "@/components/dashboard/overview";
import { requireActiveDashboardSeller } from "@/lib/backend/dashboard-guard";
import { pageMetadata } from "@/lib/metadata";

const base = pageMetadata({ title: "Seller overview", description: "Seller order, catalogue, payment, and insight overview.", path: "/dashboard" });
export const metadata: Metadata = { ...base, robots: { index: false, follow: false } };

export default async function DashboardPage() {
  await requireActiveDashboardSeller();
  return <DashboardOverview />;
}
