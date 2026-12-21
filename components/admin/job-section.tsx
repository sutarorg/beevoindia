"use client";

import { useState, type FormEvent } from "react";
import type { AdminAuditEvent, AdminJobRetryResult, AdminJobRun } from "@/lib/admin/contracts";
import { parseAdminJob, parseAdminJobRetryResult } from "@/lib/admin/parsers";
import { validateAdminConfirmation, validateAdminReason } from "@/lib/admin/validation";
import { useAdminMutation } from "./mutation";
import { AdminDialog } from "./dialog";
import { AdminListSection, type AdminColumn, type AdminFilterField } from "./data-table";
import { AdminDetailPanel, AdminMutationNotice, AdminPageHeader, AdminStatus, formatAdminDate, statusTone } from "./primitives";
import { DetailList, DetailRow } from "./detail";

function JobRetryDialog({ job, onClose, onCompleted }: { job: AdminJobRun; onClose: () => void; onCompleted: (job: AdminJobRun, audit: AdminAuditEvent) => void }) {
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useAdminMutation<AdminJobRetryResult>(`/api/admin/jobs/${encodeURIComponent(job.id)}/retry`, "PATCH", parseAdminJobRetryResult);
  const locked = mutation.status === "pending" || mutation.status === "success";
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.status === "pending") return;
    const nextErrors: Record<string, string> = {};
    const reasonError = validateAdminReason(reason);
    const confirmationError = validateAdminConfirmation(confirmed, job.name);
    if (reasonError) nextErrors.reason = reasonError;
    if (confirmationError) nextErrors.confirmation = confirmationError;
    if (job.status !== "failed" || !job.retrySafe) nextErrors.state = "The server does not mark this job as safely retryable.";
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    setErrors({});
    const result = await mutation.mutate({ expectedStatus: "failed", expectedUpdatedAt: job.updatedAt, reason: reason.trim(), confirmation: true });
    if (result.ok) onCompleted(result.data.job, result.data.audit);
  }
  return <AdminDialog open title={`Retry job · ${job.name}`} description={`Current state: ${job.status}. Retry is offered only when the server marks the run retrySafe.`} onClose={onClose} busy={mutation.status === "pending"}>
    <form className="admin-dialog-form" onSubmit={submit} noValidate>
      <AdminMutationNotice status={mutation.status} message={mutation.status === "success" ? `Retry confirmed. Audit entry ${mutation.data.audit.id}.` : mutation.status === "error" ? mutation.error.message : undefined} correlationId={mutation.status === "error" ? mutation.error.correlationId : undefined} />
      <div className="admin-current-state"><span>Expected current state</span><AdminStatus tone={statusTone(job.status)}>{job.status}</AdminStatus><small>Expected updatedAt: {job.updatedAt}</small></div>
      <div className="admin-impact-warning" role="note"><strong>Impact warning</strong><p>Retrying can repeat side effects. The server must enforce the expected failed state and updatedAt before creating a new run.</p></div>
      <div className="admin-field"><label htmlFor="job-reason">Operational reason <span aria-hidden="true">*</span></label><textarea id="job-reason" rows={4} value={reason} onChange={(event) => { setReason(event.target.value); setErrors((current) => ({ ...current, reason: "" })); }} aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? "job-reason-error" : undefined} disabled={locked} />{errors.reason ? <p id="job-reason-error" className="admin-field-error" role="alert">{errors.reason}</p> : null}</div>
      <label className="admin-confirmation"><input type="checkbox" checked={confirmed} onChange={(event) => { setConfirmed(event.target.checked); setErrors((current) => ({ ...current, confirmation: "" })); }} disabled={locked} /><span>I confirm the retry side-effect warning and audited reason for {job.name}.</span></label>{errors.confirmation ? <p className="admin-field-error" role="alert">{errors.confirmation}</p> : null}
      {errors.state ? <p className="admin-field-error" role="alert">{errors.state}</p> : null}
      <div className="admin-dialog-actions"><button type="button" className="admin-button admin-button-secondary" onClick={onClose} disabled={mutation.status === "pending"} data-admin-dialog-cancel>Cancel</button><button type="submit" className="admin-button admin-button-danger" disabled={locked} aria-busy={mutation.status === "pending" || undefined}>{mutation.status === "pending" ? "Waiting for server…" : mutation.status === "success" ? "Retry confirmed" : "Confirm and retry job"}</button></div>
    </form>
  </AdminDialog>;
}

const columns: AdminColumn<AdminJobRun>[] = [
  { key: "name", label: "Job", sortValue: (item) => item.name, render: (item) => <div className="admin-primary-cell"><strong>{item.name}</strong><span><code>{item.id}</code></span></div> },
  { key: "status", label: "Status", sortValue: (item) => item.status, render: (item) => <AdminStatus tone={statusTone(item.status)}>{item.status}</AdminStatus> },
  { key: "started", label: "Started", sortValue: (item) => item.startedAt, render: (item) => <time dateTime={item.startedAt}>{formatAdminDate(item.startedAt)}</time> },
  { key: "ended", label: "Ended", sortValue: (item) => item.endedAt, render: (item) => <time dateTime={item.endedAt ?? undefined}>{formatAdminDate(item.endedAt)}</time> },
  { key: "retry", label: "Retry safety", render: (item) => item.retrySafe ? "Server marked retryable" : "Not retryable" },
];
const filters: AdminFilterField[] = [{ name: "search", label: "Search jobs", type: "search", placeholder: "Job name or ID" }, { name: "status", label: "Status", type: "select", options: ["queued", "running", "succeeded", "failed", "cancelled"].map((value) => ({ value, label: value })) }];

export function AdminJobSection() {
  const [selected, setSelected] = useState<AdminJobRun | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  return <>
    <AdminPageHeader eyebrow="Operational jobs" title="Jobs & safe retries" description="Inspect sanitized run outcomes. Only server-marked retryable failures expose a confirmed retry action." actions={<button type="button" className="admin-button admin-button-secondary" onClick={() => setRevision((value) => value + 1)}>Refresh</button>} />
    <AdminListSection<AdminJobRun> endpoint="/api/admin/jobs" title="Job runs" description="No job tokens, stack traces, or raw provider payloads are rendered." columns={columns} parseItem={parseAdminJob} filters={filters} getRowKey={(item) => item.id} onSelect={setSelected} revisionKey={revision} emptyTitle="No job runs returned" emptyDescription="The server returned no matching job runs." />
    {selected && !dialogOpen ? <AdminDetailPanel title={selected.name} onClose={() => setSelected(null)}><div className="admin-detail-body"><DetailList><DetailRow label="Job ID"><code>{selected.id}</code></DetailRow><DetailRow label="Status">{selected.status}</DetailRow><DetailRow label="Started"><time dateTime={selected.startedAt}>{formatAdminDate(selected.startedAt)}</time></DetailRow><DetailRow label="Ended"><time dateTime={selected.endedAt ?? undefined}>{formatAdminDate(selected.endedAt)}</time></DetailRow><DetailRow label="Retry safe">{selected.retrySafe ? "Yes" : "No"}</DetailRow><DetailRow label="Sanitized result">{selected.result ?? "No result returned"}</DetailRow><DetailRow label="Sanitized error">{selected.sanitizedError ?? "No error returned"}</DetailRow><DetailRow label="Updated"><time dateTime={selected.updatedAt}>{formatAdminDate(selected.updatedAt)}</time></DetailRow></DetailList>{selected.status === "failed" && selected.retrySafe ? <button type="button" className="admin-button admin-button-danger" onClick={() => setDialogOpen(true)}>Retry job</button> : <p className="admin-fine-print">No retry control is offered for this run state.</p>}</div></AdminDetailPanel> : null}
    {selected && dialogOpen ? <JobRetryDialog key={selected.id} job={selected} onClose={() => setDialogOpen(false)} onCompleted={(updated, audit) => { setSelected(updated); setRevision((value) => value + 1); void audit; }} /> : null}
  </>;
}
