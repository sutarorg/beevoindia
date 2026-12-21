"use client";

import type { AdminOverview, AdminRecentRecord } from "@/lib/admin/contracts";
import type { AdminSection } from "@/lib/admin/contracts";
import { parseAdminOverview } from "@/lib/admin/validation";
import { useAdminResource } from "./resource";
import { AdminEmpty, AdminError, AdminLoading, AdminPageHeader, AdminPanel, AdminStatus, formatAdminDate, formatAdminINR, formatAdminNumber, statusTone } from "./primitives";

function Metric({ label, value, hint }: { label: string; value: number | null; hint?: string }) {
  return <div className="admin-metric"><span>{label}</span><strong>{formatAdminNumber(value)}</strong>{hint ? <small>{hint}</small> : <small>Server aggregate</small>}</div>;
}

function RecentRecords({ title, records, empty }: { title: string; records: AdminRecentRecord[]; empty: string }) {
  return <AdminPanel title={title} description="Latest records returned by the server; no local activity is invented."><div className="admin-recent-list">{records.length ? records.map((record) => <article key={record.id}><div><strong>{record.label}</strong><p>{record.detail}</p></div><div className="admin-recent-meta"><AdminStatus tone={statusTone(record.status)}>{record.status}</AdminStatus><time dateTime={record.createdAt}>{formatAdminDate(record.createdAt)}</time></div></article>) : <AdminEmpty title="No recent records" description={empty} />}</div></AdminPanel>;
}

export function AdminOverviewSection({ onNavigate }: { onNavigate: (section: AdminSection) => void }) {
  const resource = useAdminResource<AdminOverview>("/api/admin/overview", parseAdminOverview);
  const data = resource.status === "success" ? resource.data : null;
  return <>
    <AdminPageHeader eyebrow="Operations overview" title="Platform health, without blended ledgers" description="Real server aggregates and recent operational activity. Unavailable measures stay visibly unavailable." actions={resource.status === "error" ? <button type="button" className="admin-button admin-button-secondary" onClick={resource.retry}>Refresh</button> : undefined} />
    {resource.status === "loading" ? <AdminLoading label="Loading the server overview" /> : null}
    {resource.status === "error" ? <AdminError error={resource.error} onRetry={resource.retry} /> : null}
    {data ? <div className="admin-overview-content">
      {data.unavailable.length ? <div className="admin-degraded-note" role="status"><strong>Some sources are degraded.</strong><p>The following measures could not be loaded: {data.unavailable.join(", ")}. No substitute values are shown.</p></div> : null}
      <div className="admin-metric-grid" aria-label="Platform aggregate metrics">
        <Metric label="Platform accounts" value={data.metrics.platformAccounts} />
        <Metric label="Seller accounts" value={data.metrics.sellerAccounts} />
        <Metric label="Stores" value={data.metrics.stores} hint={`${formatAdminNumber(data.metrics.publishedStores)} published`} />
        <Metric label="Products" value={data.metrics.products} />
        <Metric label="Active subscriptions" value={data.metrics.activeSubscriptions} />
        <Metric label="Expired subscriptions" value={data.metrics.expiredSubscriptions} />
        <Metric label="Operational alerts" value={data.metrics.operationalAlerts} hint="Failed jobs, emails, webhooks, and reconciliation" />
      </div>
      <div className="admin-ledger-split">
        <AdminPanel title="BEEVO subscription payments" description="Razorpay platform receipts only. These are not customer-order payments."><div className="admin-ledger-values"><div><span>Verified receipts</span><strong>{formatAdminINR(data.platformSubscriptionPayments.verifiedTotalMinor)}</strong></div><div><span>Pending receipts</span><strong>{formatAdminINR(data.platformSubscriptionPayments.pendingTotalMinor)}</strong></div></div><p className="admin-fine-print">Currency: {data.platformSubscriptionPayments.currency}. Totals remain separate from seller-entered order records.</p></AdminPanel>
        <AdminPanel title="Seller-reported customer orders" description="Seller-entered ledger entries, not verified BEEVO receipts."><div className="admin-ledger-values"><div><span>Reported order total</span><strong>{formatAdminINR(data.sellerReportedOrderPayments.totalMinor)}</strong></div><div><span>Verification</span><AdminStatus tone="lime">Seller reported</AdminStatus></div></div><p className="admin-fine-print">Currency: {data.sellerReportedOrderPayments.currency}. Never present these entries as platform payment confirmation.</p></AdminPanel>
      </div>
      <AdminPanel title="Operational alert breakdown" description="Each alert category is reported independently by the server."><div className="admin-alert-grid"><div><span>Failed webhooks</span><strong>{formatAdminNumber(data.operationalAlerts.failedWebhooks)}</strong></div><div><span>Failed emails</span><strong>{formatAdminNumber(data.operationalAlerts.failedEmails)}</strong></div><div><span>Failed jobs</span><strong>{formatAdminNumber(data.operationalAlerts.failedJobs)}</strong></div><div><span>Reconciliation required</span><strong>{formatAdminNumber(data.operationalAlerts.reconciliationRequired)}</strong></div></div></AdminPanel>
      <div className="admin-overview-recent"><RecentRecords title="Recent signups" records={data.recentSignups} empty="The server returned no recent signup records." /><RecentRecords title="Recent stores" records={data.recentStores} empty="The server returned no recent store records." /><RecentRecords title="Recent subscription events" records={data.recentSubscriptionEvents} empty="The server returned no recent subscription events." /></div>
      <AdminPanel title="Recent audited admin actions" description="Audit entries are supplied by the server, including actor, target, reason, and outcome context."><div className="admin-audit-list">{data.recentAdminActions.length ? data.recentAdminActions.map((event) => <article key={event.id}><div><strong>{event.action}</strong><p>{event.targetLabel} · {event.reason}</p></div><div><AdminStatus tone={statusTone(event.action)}>{event.action}</AdminStatus><time dateTime={event.occurredAt}>{formatAdminDate(event.occurredAt)}</time>{event.correlationId ? <code>{event.correlationId}</code> : null}</div></article>) : <AdminEmpty title="No admin audit events" description="The server returned no audited admin actions for this view." />}</div><button type="button" className="admin-text-button admin-panel-link" onClick={() => onNavigate("audit")}>Open full audit log</button></AdminPanel>
      <p className="admin-overview-freshness">Overview freshness: <time dateTime={data.freshness}>{formatAdminDate(data.freshness)}</time> · Period: {data.period.from ? formatAdminDate(data.period.from) : "not bounded"} to {data.period.to ? formatAdminDate(data.period.to) : "not bounded"} · {data.period.timezone}</p>
    </div> : null}
  </>;
}
