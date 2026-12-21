"use client";

import type { AdminAuditEvent, AdminContact, AdminEmailOutboxItem, AdminPlatformPayment, AdminRegistryEntry, AdminSellerReportedPayment, AdminWebhookEvent } from "@/lib/admin/contracts";
import { parseAdminContact, parseAdminEmailOutboxItem, parseAdminPlatformPayment, parseAdminRegistryEntry, parseAdminSellerReportedPayment, parseAdminWebhook } from "@/lib/admin/parsers";
import { parseAdminAuditEvent } from "@/lib/admin/validation";
import { AdminResourceSection, type AdminColumn, type AdminFilterField } from "./resource-section";
import { AdminStatus, formatAdminDate, formatAdminINR, formatAdminNumber, statusTone } from "./primitives";
import { DetailList, DetailRow } from "./detail";
import { AdminSubscriptionOrderSection } from "./subscription-order-section";

const searchFilter: AdminFilterField = { name: "search", label: "Search records", type: "search", placeholder: "Name, email, reference, or ID" };
function statusFilter(values: readonly string[]): AdminFilterField { return { name: "status", label: "Status", type: "select", options: values.map((value) => ({ value, label: value.replaceAll("_", " ") })) }; }
function dateCell(value: string | null) { return <time dateTime={value ?? undefined}>{formatAdminDate(value)}</time>; }

export function AdminContactsSection() {
  const columns: AdminColumn<AdminContact>[] = [
    { key: "contact", label: "Contact", sortValue: (item) => item.name.toLowerCase(), render: (item) => <div className="admin-primary-cell"><strong>{item.name}</strong><span>{item.email}</span></div> },
    { key: "subject", label: "Subject", sortValue: (item) => item.subject, render: (item) => item.subject },
    { key: "status", label: "Status", sortValue: (item) => item.status, render: (item) => <AdminStatus tone={statusTone(item.status)}>{item.status.replaceAll("_", " ")}</AdminStatus> },
    { key: "email", label: "Email delivery", render: (item) => <AdminStatus tone={statusTone(item.emailDelivery)}>{item.emailDelivery.replaceAll("_", " ")}</AdminStatus> },
    { key: "created", label: "Received", sortValue: (item) => item.createdAt, render: (item) => dateCell(item.createdAt) },
  ];
  return <AdminResourceSection<AdminContact> endpoint="/api/admin/contacts" eyebrow="Support operations" title="Contacts & email context" description="Review support submissions and their delivery state. Message content is rendered as text, never as HTML." columns={columns} parseItem={parseAdminContact} filters={[searchFilter, statusFilter(["new", "in_progress", "resolved", "closed"])]} getRowKey={(item) => item.id} detailTitle={(item) => `Contact · ${item.name}`} renderDetail={(item) => <DetailList><DetailRow label="Name">{item.name}</DetailRow><DetailRow label="Email">{item.email}</DetailRow><DetailRow label="Subject">{item.subject}</DetailRow><DetailRow label="Message"><p className="admin-message-body">{item.message}</p></DetailRow><DetailRow label="Status">{item.status.replaceAll("_", " ")}</DetailRow><DetailRow label="Email delivery">{item.emailDelivery.replaceAll("_", " ")}</DetailRow><DetailRow label="Received">{dateCell(item.createdAt)}</DetailRow><DetailRow label="Updated">{dateCell(item.updatedAt)}</DetailRow></DetailList>} emptyTitle="No contacts returned" emptyDescription="The server returned no matching support submissions." />;
}

export function AdminEmailSection() {
  const columns: AdminColumn<AdminEmailOutboxItem>[] = [
    { key: "recipient", label: "Recipient", sortValue: (item) => item.recipient, render: (item) => item.recipient },
    { key: "status", label: "Status", sortValue: (item) => item.status, render: (item) => <AdminStatus tone={statusTone(item.status)}>{item.status}</AdminStatus> },
    { key: "attempts", label: "Attempts", sortValue: (item) => item.attempts, render: (item) => formatAdminNumber(item.attempts) },
    { key: "retry", label: "Next retry", sortValue: (item) => item.nextRetryAt, render: (item) => dateCell(item.nextRetryAt) },
    { key: "updated", label: "Updated", sortValue: (item) => item.updatedAt, render: (item) => dateCell(item.updatedAt) },
  ];
  return <AdminResourceSection<AdminEmailOutboxItem> endpoint="/api/admin/email/outbox" eyebrow="Email diagnostics" title="Email outbox" description="Provider acceptance and sanitized delivery errors only. No message bodies or provider secrets are exposed." columns={columns} parseItem={parseAdminEmailOutboxItem} filters={[searchFilter, statusFilter(["queued", "processing", "accepted", "failed"])]} getRowKey={(item) => item.id} detailTitle={(item) => `Email · ${item.recipient}`} renderDetail={(item) => <DetailList><DetailRow label="Outbox ID"><code>{item.id}</code></DetailRow><DetailRow label="Recipient">{item.recipient}</DetailRow><DetailRow label="Status">{item.status}</DetailRow><DetailRow label="Attempts">{formatAdminNumber(item.attempts)}</DetailRow><DetailRow label="Next retry">{dateCell(item.nextRetryAt)}</DetailRow><DetailRow label="Accepted">{dateCell(item.acceptedAt)}</DetailRow><DetailRow label="Last safe error">{item.lastSafeError ?? "No sanitized error returned"}</DetailRow><DetailRow label="Updated">{dateCell(item.updatedAt)}</DetailRow></DetailList>} emptyTitle="No outbox items returned" emptyDescription="The server returned no matching email outbox items." />;
}

export function AdminWebhooksSection() {
  const columns: AdminColumn<AdminWebhookEvent>[] = [
    { key: "event", label: "Event", sortValue: (item) => item.eventName, render: (item) => <div className="admin-primary-cell"><strong>{item.eventName}</strong><span><code>{item.id}</code></span></div> },
    { key: "result", label: "Result", sortValue: (item) => item.result, render: (item) => <AdminStatus tone={statusTone(item.result)}>{item.result}</AdminStatus> },
    { key: "reconciliation", label: "Reconciliation", render: (item) => <AdminStatus tone={statusTone(item.reconciliationStatus)}>{item.reconciliationStatus.replaceAll("_", " ")}</AdminStatus> },
    { key: "received", label: "Received", sortValue: (item) => item.receivedAt, render: (item) => dateCell(item.receivedAt) },
    { key: "processed", label: "Processed", sortValue: (item) => item.processedAt, render: (item) => dateCell(item.processedAt) },
  ];
  return <AdminResourceSection<AdminWebhookEvent> endpoint="/api/admin/webhooks" eyebrow="Payment event diagnostics" title="Webhooks" description="Sanitized event metadata and reconciliation state. Raw payloads, signatures, and credentials are never rendered." columns={columns} parseItem={parseAdminWebhook} filters={[searchFilter, statusFilter(["received", "processed", "rejected", "duplicate"])]} getRowKey={(item) => item.id} detailTitle={(item) => `Webhook · ${item.eventName}`} renderDetail={(item) => <DetailList><DetailRow label="Event ID"><code>{item.id}</code></DetailRow><DetailRow label="Event name">{item.eventName}</DetailRow><DetailRow label="Result">{item.result}</DetailRow><DetailRow label="Reconciliation">{item.reconciliationStatus.replaceAll("_", " ")}</DetailRow><DetailRow label="Received">{dateCell(item.receivedAt)}</DetailRow><DetailRow label="Processed">{dateCell(item.processedAt)}</DetailRow><DetailRow label="Sanitized failure">{item.sanitizedFailure ?? "No sanitized failure returned"}</DetailRow></DetailList>} emptyTitle="No webhook events returned" emptyDescription="The server returned no matching webhook events. No replay or payment confirmation is inferred." />;
}

export function AdminRegistrySection() {
  const columns: AdminColumn<AdminRegistryEntry>[] = [
    { key: "identity", label: "Administrator", sortValue: (item) => item.email, render: (item) => <div className="admin-primary-cell"><strong>{item.displayName ?? item.email}</strong><span>{item.email}</span></div> },
    { key: "auth", label: "Exact Auth UUID", render: (item) => <code>{item.authUserId}</code> },
    { key: "role", label: "Role", render: (item) => <AdminStatus tone="lime">{item.role}</AdminStatus> },
    { key: "enabled", label: "Enabled", sortValue: (item) => String(item.enabled), render: (item) => <AdminStatus tone={item.enabled ? "success" : "error"}>{item.enabled ? "Enabled" : "Disabled"}</AdminStatus> },
    { key: "updated", label: "Updated", sortValue: (item) => item.updatedAt, render: (item) => dateCell(item.updatedAt) },
  ];
  return <AdminResourceSection<AdminRegistryEntry> endpoint="/api/admin/registry" eyebrow="Controlled access registry" title="Admin registry" description="Read-only view of server-issued super_admin entries. Provisioning, promotion, and deletion require the separate audited bootstrap procedure." columns={columns} parseItem={parseAdminRegistryEntry} filters={[searchFilter]} getRowKey={(item) => item.id} detailTitle={(item) => `Registry · ${item.email}`} renderDetail={(item) => <><div className="admin-readonly-note"><strong>Read-only registry</strong><p>No role promotion, deletion, or self-provisioning control is available in this workspace.</p></div><DetailList><DetailRow label="Registry ID"><code>{item.id}</code></DetailRow><DetailRow label="Auth UUID"><code>{item.authUserId}</code></DetailRow><DetailRow label="Email">{item.email}</DetailRow><DetailRow label="Display name">{item.displayName ?? "Not recorded"}</DetailRow><DetailRow label="Role">{item.role}</DetailRow><DetailRow label="Enabled">{item.enabled ? "Yes" : "No"}</DetailRow><DetailRow label="Created">{dateCell(item.createdAt)}</DetailRow><DetailRow label="Updated">{dateCell(item.updatedAt)}</DetailRow></DetailList></>} emptyTitle="No registry entries returned" emptyDescription="The server returned no matching registry entries. Access remains deny by default." />;
}

export function AdminAuditSection() {
  const columns: AdminColumn<AdminAuditEvent>[] = [
    { key: "occurred", label: "Occurred", sortValue: (item) => item.occurredAt, render: (item) => dateCell(item.occurredAt) },
    { key: "actor", label: "Actor", sortValue: (item) => item.actorEmail, render: (item) => <div className="admin-primary-cell"><strong>{item.actorEmail}</strong><span><code>{item.actorAuthUserId}</code></span></div> },
    { key: "action", label: "Action", sortValue: (item) => item.action, render: (item) => <AdminStatus tone={statusTone(item.action)}>{item.action}</AdminStatus> },
    { key: "target", label: "Target", sortValue: (item) => item.targetLabel, render: (item) => <div className="admin-primary-cell"><strong>{item.targetLabel}</strong><span>{item.targetType} · {item.targetId}</span></div> },
    { key: "correlation", label: "Request ID", render: (item) => item.correlationId ? <code>{item.correlationId}</code> : "Not supplied" },
  ];
  return <AdminResourceSection<AdminAuditEvent> endpoint="/api/admin/audit" eyebrow="Security and operations" title="Audit log" description="Server-recorded actor, action, target, reason, state summaries, and correlation IDs for audited interventions." columns={columns} parseItem={parseAdminAuditEvent} filters={[searchFilter]} getRowKey={(item) => item.id} detailTitle={(item) => `Audit · ${item.action}`} renderDetail={(item) => <DetailList><DetailRow label="Audit ID"><code>{item.id}</code></DetailRow><DetailRow label="Actor">{item.actorEmail} · <code>{item.actorAuthUserId}</code></DetailRow><DetailRow label="Action">{item.action}</DetailRow><DetailRow label="Target">{item.targetType} · {item.targetLabel} · <code>{item.targetId}</code></DetailRow><DetailRow label="Reason">{item.reason}</DetailRow><DetailRow label="Before">{item.beforeSummary ?? "No before summary returned"}</DetailRow><DetailRow label="After">{item.afterSummary ?? "No after summary returned"}</DetailRow><DetailRow label="Occurred">{dateCell(item.occurredAt)}</DetailRow><DetailRow label="Request ID">{item.correlationId ?? "Not supplied"}</DetailRow></DetailList>} emptyTitle="No audit events returned" emptyDescription="The server returned no matching audit events. No local audit trail is fabricated." />;
}

export function AdminPaymentsSection() {
  const platformColumns: AdminColumn<AdminPlatformPayment>[] = [
    { key: "received", label: "Received", sortValue: (item) => item.receivedAt, render: (item) => dateCell(item.receivedAt) },
    { key: "amount", label: "Amount", sortValue: (item) => item.amountMinor, render: (item) => <strong>{formatAdminINR(item.amountMinor)}</strong> },
    { key: "status", label: "Receipt state", sortValue: (item) => item.status, render: (item) => <AdminStatus tone={statusTone(item.status)}>{item.status}</AdminStatus> },
    { key: "reconciliation", label: "Reconciliation", render: (item) => <AdminStatus tone={statusTone(item.reconciliationStatus)}>{item.reconciliationStatus.replaceAll("_", " ")}</AdminStatus> },
    { key: "processed", label: "Processed", sortValue: (item) => item.processedAt, render: (item) => dateCell(item.processedAt) },
  ];
  const sellerColumns: AdminColumn<AdminSellerReportedPayment>[] = [
    { key: "store", label: "Store", sortValue: (item) => item.storeSlug, render: (item) => item.storeSlug },
    { key: "order", label: "Order reference", sortValue: (item) => item.orderReference, render: (item) => <code>{item.orderReference}</code> },
    { key: "amount", label: "Reported amount", sortValue: (item) => item.amountMinor, render: (item) => <strong>{formatAdminINR(item.amountMinor)}</strong> },
    { key: "method", label: "Seller-reported method", render: (item) => item.method },
    { key: "recorded", label: "Recorded", sortValue: (item) => item.recordedAt, render: (item) => dateCell(item.recordedAt) },
    { key: "verification", label: "Verification", render: () => <AdminStatus tone="lime">Seller reported</AdminStatus> },
  ];
  return <>
    <AdminSubscriptionOrderSection />
    <AdminResourceSection<AdminPlatformPayment> endpoint="/api/admin/payments/platform" eyebrow="Payments & ledger diagnostics" title="Payments & ledger" description="Platform Razorpay subscription receipts are shown separately from seller-reported customer-order records. Never combine them." columns={platformColumns} parseItem={parseAdminPlatformPayment} filters={[searchFilter, statusFilter(["pending", "verified", "failed", "reconciliation"])]} getRowKey={(item) => item.id} detailTitle={(item) => `Platform receipt · ${item.id}`} renderDetail={(item) => <DetailList><DetailRow label="Receipt ID"><code>{item.id}</code></DetailRow><DetailRow label="Provider">Razorpay</DetailRow><DetailRow label="Amount">{formatAdminINR(item.amountMinor)} {item.currency}</DetailRow><DetailRow label="Receipt state">{item.status}</DetailRow><DetailRow label="Received">{dateCell(item.receivedAt)}</DetailRow><DetailRow label="Processed">{dateCell(item.processedAt)}</DetailRow><DetailRow label="Reconciliation">{item.reconciliationStatus.replaceAll("_", " ")}</DetailRow></DetailList>} emptyTitle="No platform receipts returned" emptyDescription="The server returned no matching BEEVO subscription receipts." />
    <AdminResourceSection<AdminSellerReportedPayment> showHeader={false} endpoint="/api/admin/payments/seller-reported" eyebrow="Separate ledger" title="Seller-reported order ledger" description="Seller-entered customer-order records only. These are not verified BEEVO receipts and are never added to platform subscription totals." columns={sellerColumns} parseItem={parseAdminSellerReportedPayment} filters={[searchFilter]} getRowKey={(item) => item.id} detailTitle={(item) => `Reported order · ${item.orderReference}`} renderDetail={(item) => <><div className="admin-readonly-note"><strong>Not a BEEVO receipt</strong><p>This is a seller-reported order ledger entry. It does not verify a Razorpay payment or BEEVO subscription.</p></div><DetailList><DetailRow label="Ledger ID"><code>{item.id}</code></DetailRow><DetailRow label="Store">{item.storeSlug}</DetailRow><DetailRow label="Order reference">{item.orderReference}</DetailRow><DetailRow label="Reported amount">{formatAdminINR(item.amountMinor)} {item.currency}</DetailRow><DetailRow label="Seller-reported method">{item.method}</DetailRow><DetailRow label="Recorded">{dateCell(item.recordedAt)}</DetailRow><DetailRow label="Verification">Seller reported</DetailRow></DetailList></>} emptyTitle="No seller-reported orders returned" emptyDescription="The server returned no matching seller-entered order records." />
  </>;
}
