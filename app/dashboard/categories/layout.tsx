import type { ReactNode } from "react";
import { requireActiveDashboardSeller } from "@/lib/backend/dashboard-guard";

export default async function CategoriesLayout({ children }: { children: ReactNode }) {
  await requireActiveDashboardSeller();
  return children;
}
