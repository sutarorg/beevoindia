import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminAccessError } from "@/components/admin/access-error";
import { AdminWorkspace } from "@/components/admin/workspace";
import { getAdminAccess } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Admin operations", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ section?: string | string[] }> }) {
  const access = await getAdminAccess();
  if (access.status === "unauthenticated") redirect("/admin/login?next=/admin");
  if (access.status !== "allowed") return <AdminAccessError access={access} />;
  const params = await searchParams;
  const requested = typeof params.section === "string" ? params.section : "overview";
  return <AdminWorkspace session={access.data} initialSection={requested} />;
}
