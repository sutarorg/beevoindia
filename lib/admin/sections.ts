import type { AdminSection } from "./contracts";

export const ADMIN_SECTIONS = [
  { id: "overview", label: "Overview", description: "Platform health and recent activity" },
  { id: "sellers", label: "Sellers & stores", description: "Seller and store operations" },
  { id: "subscriptions", label: "Subscriptions", description: "Plans, access, and interventions" },
  { id: "payments", label: "Payments & ledger", description: "Separate platform and seller ledgers" },
  { id: "contacts", label: "Contacts", description: "Support submissions" },
  { id: "email", label: "Email outbox", description: "Provider acceptance and retries" },
  { id: "jobs", label: "Jobs", description: "Job runs and safe retries" },
  { id: "webhooks", label: "Webhooks", description: "Sanitized event diagnostics" },
  { id: "registry", label: "Admin registry", description: "Enabled and disabled identities" },
  { id: "audit", label: "Audit log", description: "Audited administrative actions" },
] as const satisfies ReadonlyArray<{ id: AdminSection; label: string; description: string }>;

export function isAdminSection(value: unknown): value is AdminSection {
  return typeof value === "string" && ADMIN_SECTIONS.some((section) => section.id === value);
}

export function adminSectionLabel(section: AdminSection) {
  return ADMIN_SECTIONS.find((candidate) => candidate.id === section)?.label ?? "Overview";
}
