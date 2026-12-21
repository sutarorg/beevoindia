import { useId, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Clock3, LoaderCircle, X } from "lucide-react";
import type { AdminFailure } from "@/lib/admin/contracts";
import { cn } from "@/lib/utils";

export function AdminPageHeader({ eyebrow, title, description, actions, freshness }: { eyebrow: string; title: string; description: string; actions?: ReactNode; freshness?: string }) {
  return <div className="admin-page-header"><div><p className="admin-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="admin-page-description">{description}</p></div><div className="admin-page-actions">{freshness ? <p className="admin-freshness"><Clock3 size={14} aria-hidden="true" />Freshness {formatAdminDate(freshness)}</p> : null}{actions}</div></div>;
}

export function AdminPanel({ title, description, actions, children, className }: { title: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={cn("admin-panel", className)}><div className="admin-panel-header"><div><h2>{title}</h2>{description ? <p>{description}</p> : null}</div>{actions ? <div className="admin-panel-actions">{actions}</div> : null}</div>{children}</section>;
}

export function AdminStatus({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "error" | "lime" }) {
  return <span className={cn("admin-status", `admin-status-${tone}`)}>{children}</span>;
}

export function statusTone(status: string): "neutral" | "success" | "warning" | "error" | "lime" {
  if (["active", "published", "verified", "processed", "accepted", "succeeded", "complete", "enabled", "resolved"].includes(status)) return "success";
  if (["failed", "rejected", "disabled", "expired", "archived", "cancelled"].includes(status)) return "error";
  if (["pending", "queued", "processing", "running", "reconciliation", "required", "in_progress", "suspended"].includes(status)) return "warning";
  if (["manual_grant", "seller_reported"].includes(status)) return "lime";
  return "neutral";
}

export function AdminError({ error, onRetry }: { error: AdminFailure; onRetry?: () => void }) {
  return <div className="admin-state admin-state-error" role="alert"><AlertCircle size={22} aria-hidden="true" /><div><h2>We couldn’t load this admin resource</h2><p>{error.message}</p>{error.correlationId ? <p className="admin-correlation">Request ID: <code>{error.correlationId}</code></p> : null}{onRetry ? <button type="button" className="admin-button admin-button-secondary" onClick={onRetry}>Try again</button> : null}</div></div>;
}

export function AdminEmpty({ title, description }: { title: string; description: string }) {
  return <div className="admin-state admin-state-empty"><CheckCircle2 size={22} aria-hidden="true" /><div><h2>{title}</h2><p>{description}</p></div></div>;
}

export function AdminLoading({ label = "Loading admin data" }: { label?: string }) {
  return <div className="admin-loading" role="status" aria-busy="true"><LoaderCircle className="admin-spinner" size={18} aria-hidden="true" /><span>{label}</span></div>;
}

export function AdminDetailPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  return <aside className="admin-detail-panel" aria-labelledby={titleId}><div className="admin-detail-header"><div><p className="admin-eyebrow">Operational detail</p><h2 id={titleId}>{title}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close detail panel"><X size={19} aria-hidden="true" /></button></div>{children}</aside>;
}

export function AdminMutationNotice({ status, message, correlationId }: { status: "idle" | "pending" | "success" | "error"; message?: string; correlationId?: string }) {
  if (status === "idle") return null;
  if (status === "pending") return <div className="admin-mutation admin-mutation-pending" role="status"><LoaderCircle className="admin-spinner" size={17} aria-hidden="true" /><span>Waiting for the server to confirm this action. Duplicate submission is disabled.</span></div>;
  if (status === "error") return <div className="admin-mutation admin-mutation-error" role="alert"><AlertCircle size={17} aria-hidden="true" /><div><strong>Not confirmed.</strong><p>{message ?? "The server did not confirm this change. Your entries are preserved."}</p>{correlationId ? <p className="admin-correlation">Request ID: <code>{correlationId}</code></p> : null}</div></div>;
  return <div className="admin-mutation admin-mutation-success" role="status"><CheckCircle2 size={17} aria-hidden="true" /><div><strong>Backend confirmed.</strong><p>{message ?? "The server confirmed this audited action."}</p></div></div>;
}

export function formatAdminDate(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date) : "Invalid date";
}

export function formatAdminINR(minor: number | null | undefined) {
  if (minor === null || minor === undefined) return "Unavailable";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);
}

export function formatAdminNumber(value: number | null | undefined) {
  return value === null || value === undefined ? "Unavailable" : value.toLocaleString("en-IN");
}
