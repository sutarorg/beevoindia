"use client";

import { useState, type FormEvent } from "react";
import type { AdminAuditEvent, AdminLifecycleResult, AdminSellerListItem, AdminSellerLifecycle } from "@/lib/admin/contracts";
import { parseAdminLifecycleResult, parseAdminSeller } from "@/lib/admin/parsers";
import { validateAdminConfirmation, validateAdminReason } from "@/lib/admin/validation";
import { useAdminMutation } from "./mutation";
import { AdminDialog } from "./dialog";
import { AdminListSection, type AdminColumn, type AdminFilterField } from "./data-table";
import { AdminDetailPanel, AdminMutationNotice, AdminPageHeader, AdminStatus, formatAdminDate, statusTone } from "./primitives";
import { DetailList, DetailRow } from "./detail";

const lifecycleOptions: readonly { value: AdminSellerLifecycle; label: string }[] = [
  { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }, { value: "archived", label: "Archived" },
];

function lifecycleImpact(state: AdminSellerLifecycle) {
  if (state === "suspended") return "Impact warning: seller and store access may be paused while the server records the suspension. Existing records are not erased by this control.";
  if (state === "archived") return "Impact warning: archiving is a lifecycle intervention. The server must confirm the resulting store and seller state before this is considered complete.";
  return "Impact warning: activating restores only the access state confirmed by the server. It does not confirm payment, verification, or store publication.";
}

function SellerLifecycleDialog({ seller, onClose, onCompleted }: { seller: AdminSellerListItem; onClose: () => void; onCompleted: (seller: AdminSellerListItem, audit: AdminAuditEvent) => void }) {
  const [desiredState, setDesiredState] = useState<AdminSellerLifecycle>(seller.lifecycleStatus);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useAdminMutation<AdminLifecycleResult>(`/api/admin/sellers/${encodeURIComponent(seller.id)}/lifecycle`, "PATCH", parseAdminLifecycleResult);
  const locked = mutation.status === "pending" || mutation.status === "success";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.status === "pending") return;
    const nextErrors: Record<string, string> = {};
    const reasonError = validateAdminReason(reason);
    const confirmationError = validateAdminConfirmation(confirmed, seller.sellerName);
    if (reasonError) nextErrors.reason = reasonError;
    if (confirmationError) nextErrors.confirmation = confirmationError;
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setErrors({});
    const result = await mutation.mutate({ desiredState, reason: reason.trim(), confirmation: true, expectedUpdatedAt: seller.updatedAt });
    if (result.ok) onCompleted(result.data.seller, result.data.audit);
  }

  return <AdminDialog open title={`Lifecycle intervention · ${seller.sellerName}`} description={`Current state: ${seller.lifecycleStatus}. Desired state: ${desiredState}. This action requires a reason, impact acknowledgement, and server confirmation.`} onClose={onClose} busy={mutation.status === "pending"}>
    <form className="admin-dialog-form" onSubmit={submit} noValidate>
      <AdminMutationNotice status={mutation.status} message={mutation.status === "success" ? `Lifecycle change confirmed. Audit entry ${mutation.data.audit.id}.` : mutation.status === "error" ? mutation.error.message : undefined} correlationId={mutation.status === "error" ? mutation.error.correlationId : undefined} />
      <div className="admin-current-state"><span>Current server state</span><AdminStatus tone={statusTone(seller.lifecycleStatus)}>{seller.lifecycleStatus}</AdminStatus><small>Expected updatedAt: {seller.updatedAt}</small></div>
      <div className="admin-field"><label htmlFor="lifecycle-state">Desired state</label><select id="lifecycle-state" value={desiredState} onChange={(event) => setDesiredState(event.target.value as AdminSellerLifecycle)} disabled={locked}>{lifecycleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>{errors.desiredState ? <p className="admin-field-error" role="alert">{errors.desiredState}</p> : null}</div>
      <div className="admin-impact-warning" role="note"><strong>Impact warning</strong><p>{lifecycleImpact(desiredState)}</p></div>
      <div className="admin-field"><label htmlFor="lifecycle-reason">Operational reason <span aria-hidden="true">*</span></label><textarea id="lifecycle-reason" rows={4} value={reason} onChange={(event) => { setReason(event.target.value); setErrors((current) => ({ ...current, reason: "" })); }} aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? "lifecycle-reason-error" : undefined} disabled={locked} placeholder="Explain why this intervention is needed" />{errors.reason ? <p id="lifecycle-reason-error" className="admin-field-error" role="alert">{errors.reason}</p> : null}</div>
      <label className="admin-confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setErrors((current) => ({ ...current, confirmation: "" })); }} disabled={locked} /><span>I confirm the current state, desired state, impact, and audited reason for {seller.sellerName}.</span></label>{errors.confirmation ? <p className="admin-field-error" role="alert">{errors.confirmation}</p> : null}
      <div className="admin-dialog-actions"><button type="button" className="admin-button admin-button-secondary" onClick={onClose} disabled={mutation.status === "pending"} data-admin-dialog-cancel>Cancel</button><button type="submit" className="admin-button admin-button-danger" disabled={locked} aria-busy={mutation.status === "pending" || undefined}>{mutation.status === "pending" ? "Waiting for server…" : mutation.status === "success" ? "Lifecycle change confirmed" : "Confirm and apply lifecycle change"}</button></div>
    </form>
  </AdminDialog>;
}

const columns: AdminColumn<AdminSellerListItem>[] = [
  { key: "seller", label: "Seller", sortValue: (item) => item.sellerName.toLowerCase(), render: (item) => <div className="admin-primary-cell"><strong>{item.sellerName}</strong><span>{item.sellerEmail}</span></div> },
  { key: "store", label: "Store", sortValue: (item) => item.store?.slug ?? "", render: (item) => item.store ? <div className="admin-primary-cell"><strong>{item.store.displayName}</strong><span>@{item.store.slug}</span></div> : <span>No store created</span> },
  { key: "lifecycle", label: "Lifecycle", sortValue: (item) => item.lifecycleStatus, render: (item) => <AdminStatus tone={statusTone(item.lifecycleStatus)}>{item.lifecycleStatus}</AdminStatus> },
  { key: "subscription", label: "BEEVO access", render: (item) => <div className="admin-primary-cell"><AdminStatus tone={statusTone(item.subscription.status)}>{item.subscription.status}</AdminStatus><span>{item.subscription.accessSource.replaceAll("_", " ")}</span></div> },
  { key: "updated", label: "Updated", sortValue: (item) => item.updatedAt, render: (item) => <time dateTime={item.updatedAt}>{formatAdminDate(item.updatedAt)}</time> },
];

const filters: AdminFilterField[] = [
  { name: "search", label: "Search seller or store", type: "search", placeholder: "Name, email, or slug" },
  { name: "lifecycleStatus", label: "Lifecycle", type: "select", options: lifecycleOptions },
];

export function AdminSellerSection() {
  const [selected, setSelected] = useState<AdminSellerListItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const openDialog = (seller: AdminSellerListItem) => { setSelected(seller); setDialogOpen(true); };
  return <>
    <AdminPageHeader eyebrow="Seller and store operations" title="Seller & store operations" description="Review verified account state, store publication, BEEVO access, and audited lifecycle interventions." actions={<button type="button" className="admin-button admin-button-secondary" onClick={() => setRevision((value) => value + 1)}>Refresh</button>} />
    <AdminListSection<AdminSellerListItem> endpoint="/api/admin/sellers" title="Seller and store records" description="Current server state is required before any lifecycle action." columns={columns} parseItem={parseAdminSeller} filters={filters} getRowKey={(item) => item.id} onSelect={setSelected} rowActions={(item) => <button type="button" className="admin-text-button" onClick={() => openDialog(item)}>Lifecycle</button>} revisionKey={revision} emptyTitle="No seller records returned" emptyDescription="The server returned no matching sellers. This is not a demo or fallback dataset." />
    {selected && !dialogOpen ? <AdminDetailPanel title={selected.sellerName} onClose={() => setSelected(null)}><div className="admin-detail-body"><DetailList><DetailRow label="Auth / seller ID"><code>{selected.id}</code></DetailRow><DetailRow label="Email verification">{selected.emailVerified ? "Verified" : "Not verified"}</DetailRow><DetailRow label="Store">{selected.store ? `${selected.store.displayName} (@${selected.store.slug})` : "No store created"}</DetailRow><DetailRow label="Store lifecycle">{selected.store?.lifecycleStatus ?? "Not available"}</DetailRow><DetailRow label="Publication">{selected.store?.publicationStatus ?? "Not available"}</DetailRow><DetailRow label="Subscription">{selected.subscription.status} · {selected.subscription.planId ?? "No plan"}</DetailRow><DetailRow label="Access source">{selected.subscription.accessSource.replaceAll("_", " ")}</DetailRow><DetailRow label="Updated"><time dateTime={selected.updatedAt}>{formatAdminDate(selected.updatedAt)}</time></DetailRow></DetailList>{selected.issues.length ? <div className="admin-issue-list"><strong>Recorded issues</strong><ul>{selected.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div> : <p className="admin-fine-print">No record issues were returned.</p>}<button type="button" className="admin-button admin-button-danger" onClick={() => setDialogOpen(true)}>Change lifecycle</button></div></AdminDetailPanel> : null}
    {selected && dialogOpen ? <SellerLifecycleDialog key={selected.id} seller={selected} onClose={() => setDialogOpen(false)} onCompleted={(updated, audit) => { setSelected(updated); setRevision((value) => value + 1); void audit; }} /> : null}
  </>;
}
