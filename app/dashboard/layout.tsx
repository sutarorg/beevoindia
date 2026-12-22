import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/shell";
import { requireDashboardSeller } from "@/lib/backend/dashboard-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seller workspace",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireDashboardSeller();
  return <DashboardShell>{children}</DashboardShell>;
}
