"use client";

import { useState, type FormEvent } from "react";
import type { AdminAuditEvent, AdminSubscriptionInterventionResult, AdminSubscriptionListItem } from "@/lib/admin/contracts";
import { parseAdminSubscription, parseAdminSubscriptionInterventionResult } from "@/lib/admin/parsers";
import { validateAdminConfirmation, validateAdminReason } from "@/lib/admin/validation";
import { useAdminMutation } from "./mutation";
import { AdminDialog } from "./dialog";
import { AdminListSection, type AdminColumn, type AdminFilterField } from "./data-table";
import { AdminDetailPanel, AdminMutationNotice, AdminPageHeader, AdminStatus, formatAdminDate, statusTone } from "./primitives";
import { DetailList, DetailRow } from "./detail";

type InterventionAction = "extend" | "manual_grant";

function SubscriptionInterventionDialog({ subscription, onClose, onCompleted }: { subscription: AdminSubscriptionListItem; onClose: () => void; onCompleted: (subscription: AdminSubscriptionListItem, audit: AdminAuditEvent) => void }) {
  const [action, setAction] = useState<InterventionAction>("extend");
  const [newEndsAt, setNewEndsAt] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useAdminMutation<AdminSubscriptionInterventionResult>(`/api/admin/subscriptions/${encodeURIComponent(subscription.id)}/intervention`, "PATCH", parseAdminSubscriptionInterventionResult);
  const locked = mutation.status === "pending" || mutation.status === "success";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.status === "pending") return;
    const nextErrors: Record<string, string> = {};
    if (!newEndsAt || !Number.isFinite(Date.parse(newEndsAt))) nextErrors.newEndsAt = "Choose a valid new end date and time.";
    const reasonError = validateAdminReason(reason);
    const confirmationError = validateAdminConfirmation(confirmed, `${subscription.storeSlug} subscription`);
    if (reasonError) nextErrors.reason = reasonError;
    if (confirmationError) nextErrors.confirmation = confirmationError;
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setErrors({});
    const result = await mutation.mutate({ action, newEndsAt: new Date(newEndsAt).toISOString(), reason: reason.trim(), confirmation: true, expectedUpdatedAt: subscription.updatedAt });
    if (result.ok) onCompleted(result.data.subscription, result.data.audit);
  }

  return <AdminDialog open title={`Subscription intervention · ${subscription.storeSlug}`} description={`Current state: ${subscription.status}. This changes access or its recorded end date only; it is not a payment confirmation.`} onClose={onClose} busy={mutation.status === "pending"}>
    <form className="admin-dialog-form" onSubmit={submit} noValidate>
      <AdminMutationNotice status={mutation.status} message={mutation.status === "success" ? `Subscription intervention confirmed. Audit entry ${mutation.data.audit.id}.` : mutation.status === "error" ? mutation.error.message : undefined} correlationId={mutation.status === "error" ? mutation.error.correlationId : undefined} />
      <div className="admin-current-state"><span>Current server state</span><AdminStatus tone={statusTone(subscription.status)}>{subscription.status}</AdminStatus><small>Expected updatedAt: {subscription.updatedAt}</small></div>
      <div className="admin-field"><label htmlFor="subscription-action">Intervention</label><select id="subscription-action" value={action} onChange={(event) => setAction(event.target.value as InterventionAction)} disabled={locked}><option value="extend">Extend recorded access</option><option value="manual_grant">Manual access grant</option></select></div>
      <div className="admin-field"><label htmlFor="subscription-end">New end date and time <span aria-hidden="true">*</span></label><input id="subscription-end" type="datetime-local" value={newEndsAt} onChange={(event) => { setNewEndsAt(event.target.value); setErrors((current) => ({ ...current, newEndsAt: "" })); }} aria-invalid={Boolean(errors.newEndsAt)} aria-describedby={errors.newEndsAt ? "subscription-end-error" : undefined} disabled={locked} />{errors.newEndsAt ? <p id="subscription-end-error" className="admin-field-error" role="alert">{errors.newEndsAt}</p> : null}</div>
      <div className="admin-impact-warning" role="note"><strong>Impact warning</strong><p>{action === "manual_grant" ? "A manual grant changes access only. It does not create or verify a Razorpay receipt, and must not be represented as payment." : "Extending access changes the recorded subscription end state. The server must confirm the new state and audit entry."}</p></div>
      <div className="admin-field"><label htmlFor="subscription-reason">Operational reason <span aria-hidden="true">*</span></label><textarea id="subscription-reason" rows={4} value={reason} onChange={(event) => { setReason(event.target.value); setErrors((current) => ({ ...current, reason: "" })); }} aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? "subscription-reason-error" : undefined} disabled={locked} placeholder="Explain the access intervention" />{errors.reason ? <p id="subscription-reason-error" className="admin-field-error" role="alert">{errors.reason}</p> : null}</div>
      <label className="admin-confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setErrors((current) => ({ ...current, confirmation: "" })); }} disabled={locked} /><span>I confirm this is an audited access intervention, not a payment confirmation, for {subscription.storeSlug}.</span></label>{errors.confirmation ? <p className="admin-field-error" role="alert">{errors.confirmation}</p> : null}
      <div className="admin-dialog-actions"><button type="button" className="admin-button admin-button-secondary" onClick={onClose} disabled={mutation.status === "pending"} data-admin-dialog-cancel>Cancel</button><button type="submit" className="admin-button admin-button-danger" disabled={locked} aria-busy={mutation.status === "pending" || undefined}>{mutation.status === "pending" ? "Waiting for server…" : mutation.status === "success" ? "Intervention confirmed" : "Confirm and apply intervention"}</button></div>
    </form>
  </AdminDialog>;
}

const columns: AdminColumn<AdminSubscriptionListItem>[] = [
  { key: "store", label: "Store", sortValue: (item) => item.storeSlug, render: (item) => <div className="admin-primary-cell"><strong>{item.storeSlug}</strong><span>{item.sellerId}</span></div> },
  { key: "plan", label: "Plan", sortValue: (item) => item.planId, render: (item) => <strong>{item.planId}</strong> },
  { key: "status", label: "Access state", sortValue: (item) => item.status, render: (item) => <AdminStatus tone={statusTone(item.status)}>{item.status}</AdminStatus> },
  { key: "payment", label: "Payment state", render: (item) => <AdminStatus tone={statusTone(item.paymentState)}>{item.paymentState.replaceAll("_", " ")}</AdminStatus> },
  { key: "ends", label: "Ends", sortValue: (item) => item.endsAt, render: (item) => <time dateTime={item.endsAt ?? undefined}>{formatAdminDate(item.endsAt)}</time> },
  { key: "updated", label: "Updated", sortValue: (item) => item.updatedAt, render: (item) => <time dateTime={item.updatedAt}>{formatAdminDate(item.updatedAt)}</time> },
];
const filters: AdminFilterField[] = [{ name: "search", label: "Search subscription", type: "search", placeholder: "Store or subscription ID" }, { name: "status", label: "Access state", type: "select", options: ["none", "pending", "active", "expired", "manual_grant", "failed", "reconciliation"].map((value) => ({ value, label: value.replaceAll("_", " ") })) }];

export function AdminSubscriptionSection() {
  const [selected, setSelected] = useState<AdminSubscriptionListItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  return <>
    <AdminPageHeader eyebrow="BEEVO subscriptions" title="Subscriptions & access interventions" description="Platform subscription state is separate from seller-reported customer orders. Interventions never confirm a receipt." actions={<button type="button" className="admin-button admin-button-secondary" onClick={() => setRevision((value) => value + 1)}>Refresh</button>} />
    <AdminListSection<AdminSubscriptionListItem> endpoint="/api/admin/subscriptions" title="Subscription records" description="Current state and updatedAt are sent with every intervention for concurrency protection." columns={columns} parseItem={parseAdminSubscription} filters={filters} getRowKey={(item) => item.id} onSelect={setSelected} rowActions={(item) => <button type="button" className="admin-text-button" onClick={() => { setSelected(item); setDialogOpen(true); }}>Intervene</button>} revisionKey={revision} emptyTitle="No subscription records returned" emptyDescription="The server returned no matching subscriptions. No access grant is inferred." />
    {selected && !dialogOpen ? <AdminDetailPanel title={`Subscription · ${selected.storeSlug}`} onClose={() => setSelected(null)}><div className="admin-detail-body"><DetailList><DetailRow label="Subscription ID"><code>{selected.id}</code></DetailRow><DetailRow label="Seller ID"><code>{selected.sellerId}</code></DetailRow><DetailRow label="Plan">{selected.planId}</DetailRow><DetailRow label="Access state">{selected.status}</DetailRow><DetailRow label="Access source">{selected.accessSource.replaceAll("_", " ")}</DetailRow><DetailRow label="Payment state">{selected.paymentState.replaceAll("_", " ")}</DetailRow><DetailRow label="Starts"><time dateTime={selected.startsAt ?? undefined}>{formatAdminDate(selected.startsAt)}</time></DetailRow><DetailRow label="Ends"><time dateTime={selected.endsAt ?? undefined}>{formatAdminDate(selected.endsAt)}</time></DetailRow><DetailRow label="Updated"><time dateTime={selected.updatedAt}>{formatAdminDate(selected.updatedAt)}</time></DetailRow></DetailList><button type="button" className="admin-button admin-button-danger" onClick={() => setDialogOpen(true)}>Intervene</button></div></AdminDetailPanel> : null}
    {selected && dialogOpen ? <SubscriptionInterventionDialog key={selected.id} subscription={selected} onClose={() => setDialogOpen(false)} onCompleted={(updated, audit) => { setSelected(updated); setRevision((value) => value + 1); void audit; }} /> : null}
  </>;
}
