"use client";

import { useState, type FormEvent } from "react";
import type { AdminAuditEvent, AdminSubscriptionOrder, AdminSubscriptionOrderReconcileResult } from "@/lib/admin/contracts";
import { parseAdminSubscriptionOrder, parseAdminSubscriptionOrderReconcileResult } from "@/lib/admin/parsers";
import { validateAdminConfirmation, validateAdminReason } from "@/lib/admin/validation";
import { useAdminMutation } from "./mutation";
import { AdminDialog } from "./dialog";
import { AdminListSection, type AdminColumn, type AdminFilterField } from "./data-table";
import { AdminMutationNotice, AdminStatus, formatAdminDate, formatAdminINR, statusTone } from "./primitives";

function RecoveryDialog({ order, onClose, onCompleted }: { order: AdminSubscriptionOrder; onClose: () => void; onCompleted: (order: AdminSubscriptionOrder, audit: AdminAuditEvent) => void }) {
  const [providerOrderId, setProviderOrderId] = useState(order.providerOrderId ?? "");
  const [providerPaymentId, setProviderPaymentId] = useState(order.providerPaymentId ?? "");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useAdminMutation<AdminSubscriptionOrderReconcileResult>(`/api/admin/subscription-orders/${encodeURIComponent(order.id)}/reconcile`, "PATCH", parseAdminSubscriptionOrderReconcileResult);
  const locked = mutation.status === "pending" || mutation.status === "success";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.status === "pending") return;
    const nextErrors: Record<string, string> = {};
    if (!/^order_[A-Za-z0-9_-]+$/.test(providerOrderId.trim())) nextErrors.providerOrderId = "Enter the Razorpay order id from the provider dashboard.";
    if (providerPaymentId.trim() && !/^pay_[A-Za-z0-9_-]+$/.test(providerPaymentId.trim())) nextErrors.providerPaymentId = "Enter a valid Razorpay payment id, or leave this blank.";
    const reasonError = validateAdminReason(reason);
    const confirmationError = validateAdminConfirmation(confirmed, `${order.storeSlug} subscription order`);
    if (reasonError) nextErrors.reason = reasonError;
    if (confirmationError) nextErrors.confirmation = confirmationError;
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setErrors({});
    const result = await mutation.mutate({
      providerOrderId: providerOrderId.trim(),
      providerPaymentId: providerPaymentId.trim() || null,
      reason: reason.trim(), confirmation: true, expectedUpdatedAt: order.updatedAt,
    });
    if (result.ok) onCompleted(result.data.order, result.data.audit);
  }

  return <AdminDialog open title={`Subscription order recovery · ${order.storeSlug}`} description="The server fetches Razorpay again. Enter IDs from the provider dashboard; never paste credentials or raw provider payloads." onClose={onClose} busy={mutation.status === "pending"}>
    <form className="admin-dialog-form" onSubmit={submit} noValidate>
      <AdminMutationNotice status={mutation.status} message={mutation.status === "success" ? `Reconciliation response confirmed. Audit entry ${mutation.data.audit.id}; current order state: ${mutation.data.order.status}.` : mutation.status === "error" ? mutation.error.message : undefined} correlationId={mutation.status === "error" ? mutation.error.correlationId : undefined} />
      <div className="admin-current-state"><span>Current server state</span><AdminStatus tone={statusTone(order.status)}>{order.status}</AdminStatus><small>Expected updatedAt: {order.updatedAt}</small></div>
      <div className="admin-field"><label htmlFor="recovery-provider-order">Razorpay order id <span aria-hidden="true">*</span></label><input id="recovery-provider-order" value={providerOrderId} onChange={(event) => { setProviderOrderId(event.target.value); setErrors((current) => ({ ...current, providerOrderId: "" })); }} aria-invalid={Boolean(errors.providerOrderId)} aria-describedby={errors.providerOrderId ? "recovery-provider-order-error" : undefined} disabled={locked} placeholder="order_…" />{errors.providerOrderId ? <p id="recovery-provider-order-error" className="admin-field-error" role="alert">{errors.providerOrderId}</p> : null}</div>
      <div className="admin-field"><label htmlFor="recovery-provider-payment">Razorpay payment id (optional)</label><input id="recovery-provider-payment" value={providerPaymentId} onChange={(event) => { setProviderPaymentId(event.target.value); setErrors((current) => ({ ...current, providerPaymentId: "" })); }} aria-invalid={Boolean(errors.providerPaymentId)} aria-describedby={errors.providerPaymentId ? "recovery-provider-payment-error" : "recovery-provider-payment-hint"} disabled={locked} placeholder="pay_…" />{errors.providerPaymentId ? <p id="recovery-provider-payment-error" className="admin-field-error" role="alert">{errors.providerPaymentId}</p> : <p id="recovery-provider-payment-hint" className="admin-field-hint">Leave blank to attach an unpaid order. A paid order without a payment id remains in reconciliation.</p>}</div>
      <div className="admin-impact-warning" role="note"><strong>Provider verification required</strong><p>The server checks the order’s seller, intent, plan, INR amount, currency, and status. This action never creates a payment or manual access grant by itself.</p></div>
      <div className="admin-field"><label htmlFor="recovery-reason">Operational reason <span aria-hidden="true">*</span></label><textarea id="recovery-reason" rows={4} value={reason} onChange={(event) => { setReason(event.target.value); setErrors((current) => ({ ...current, reason: "" })); }} aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? "recovery-reason-error" : undefined} disabled={locked} placeholder="Explain the provider-dashboard evidence and recovery action" />{errors.reason ? <p id="recovery-reason-error" className="admin-field-error" role="alert">{errors.reason}</p> : null}</div>
      <label className="admin-confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setErrors((current) => ({ ...current, confirmation: "" })); }} disabled={locked} /><span>I confirm these provider IDs and understand that this audited action may attach or reconcile the subscription order.</span></label>{errors.confirmation ? <p className="admin-field-error" role="alert">{errors.confirmation}</p> : null}
      <div className="admin-dialog-actions"><button type="button" className="admin-button admin-button-secondary" onClick={onClose} disabled={mutation.status === "pending"} data-admin-dialog-cancel>Close</button><button type="submit" className="admin-button admin-button-danger" disabled={locked} aria-busy={mutation.status === "pending" || undefined}>{mutation.status === "pending" ? "Fetching and reconciling…" : mutation.status === "success" ? "Response confirmed" : "Fetch provider data and reconcile"}</button></div>
    </form>
  </AdminDialog>;
}

const columns: AdminColumn<AdminSubscriptionOrder>[] = [
  { key: "store", label: "Store / plan", sortValue: (item) => item.storeSlug, render: (item) => <div className="admin-primary-cell"><strong>{item.storeSlug}</strong><span>{item.planId} · {item.sellerId}</span></div> },
  { key: "status", label: "Order state", sortValue: (item) => item.status, render: (item) => <AdminStatus tone={statusTone(item.status)}>{item.status}</AdminStatus> },
  { key: "provider", label: "Provider order", render: (item) => item.providerOrderId ? <code>{item.providerOrderId}</code> : "Not attached" },
  { key: "amount", label: "Amount", sortValue: (item) => item.amountMinor, render: (item) => <strong>{formatAdminINR(item.amountMinor)}</strong> },
  { key: "updated", label: "Updated", sortValue: (item) => item.updatedAt, render: (item) => <time dateTime={item.updatedAt}>{formatAdminDate(item.updatedAt)}</time> },
];
const filters: AdminFilterField[] = [
  { name: "search", label: "Search order", type: "search", placeholder: "Order or provider ID" },
  { name: "status", label: "Order state", type: "select", options: ["unresolved", "pending", "reconciliation", "verified", "failed", "expired"].map((value) => ({ value, label: value.replaceAll("_", " ") })) },
];

export function AdminSubscriptionOrderSection() {
  const [selected, setSelected] = useState<AdminSubscriptionOrder | null>(null);
  const [revision, setRevision] = useState(0);
  return <>
    <AdminListSection<AdminSubscriptionOrder> endpoint="/api/admin/subscription-orders" title="Subscription order recovery" description="Durable intents and provider-linked orders. Reconciliation requires fresh Razorpay evidence and an audited admin action." columns={columns} parseItem={parseAdminSubscriptionOrder} filters={filters} getRowKey={(item) => item.id} rowActions={(item) => ["pending", "reconciliation"].includes(item.status) ? <button type="button" className="admin-text-button" onClick={() => setSelected(item)}>Reconcile</button> : null} revisionKey={revision} emptyTitle="No subscription orders returned" emptyDescription="The server returned no matching durable orders. No provider status is inferred." />
    {selected ? <RecoveryDialog key={selected.id} order={selected} onClose={() => setSelected(null)} onCompleted={(updated, audit) => { setSelected(updated); setRevision((value) => value + 1); void audit; }} /> : null}
  </>;
}
