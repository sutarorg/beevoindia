"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CircleDollarSign, ClipboardList, Package, TrendingUp } from "lucide-react";
import type { SellerOverview } from "@/lib/seller/contracts";
import { DashboardPageHeader, SellerEmpty, SellerError, SellerPanel, SellerStatus, formatDate, formatINR } from "./primitives";
import { useSellerResource } from "./resource";

function Kpi({ label, value, icon, note, currency = false }: { label: string; value: number | null; icon: ReactNode; note: string; currency?: boolean }) {
  return <div className="seller-kpi"><span className="seller-kpi-icon">{icon}</span><div><span>{label}</span><strong>{value === null ? "—" : currency ? formatINR(value) : value.toLocaleString("en-IN")}</strong><p>{note}</p></div></div>;
}

function UnavailableSection({ label }: { label: string }) {
  return <p className="seller-section-unavailable">{label} will appear only after the seller service returns data.</p>;
}

export function DashboardOverview() {
  const resource = useSellerResource<SellerOverview>("/api/seller/overview");
  const data = resource.status === "success" ? resource.data : null;
  const kpis = data?.kpis;

  return (
    <>
      <DashboardPageHeader
        eyebrow="Overview"
        title="Your seller workspace"
        description="A truthful view of order requests, seller-reported payments, catalogue activity, and store insights."
        actions={<Link href="/dashboard/products/new" className="seller-button seller-button-primary">Add a product<ArrowRight size={16} aria-hidden="true" /></Link>}
      />
      {resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : null}
      {resource.status === "loading" ? <div className="seller-kpi-grid" aria-label="Loading overview KPIs">{[1, 2, 3, 4].map((item) => <div className="seller-kpi seller-kpi-skeleton" key={item}><span className="seller-skeleton-line" /><span className="seller-skeleton-line seller-skeleton-long" /></div>)}</div> : (
        <div className="seller-kpi-grid">
          <Kpi label="Order requests" value={kpis ? kpis.orderRequests : null} icon={<ClipboardList size={20} aria-hidden="true" />} note="Customer requests, not confirmed sales" />
          <Kpi label="Requested order value" value={kpis ? kpis.requestedOrderValue : null} icon={<TrendingUp size={20} aria-hidden="true" />} note="Requested value; not unqualified revenue" currency />
          <Kpi label="Seller-reported payments" value={kpis ? kpis.sellerReportedPayments : null} icon={<CircleDollarSign size={20} aria-hidden="true" />} note="Recorded by seller; not BEEVO-verified" currency />
          <Kpi label="Outstanding balance" value={kpis ? kpis.outstandingBalance : null} icon={<Package size={20} aria-hidden="true" />} note="Requested value less seller-reported payments" currency />
        </div>
      )}
      <div className="seller-overview-grid">
        <SellerPanel title="Financial" description="Seller-reported amounts stay separate from BEEVO subscription receipts.">
          {data ? <div className="seller-financial-list"><div><span>Requested order value</span><strong>{formatINR(data.kpis.requestedOrderValue)}</strong></div><div><span>Seller-reported payments</span><strong>{formatINR(data.kpis.sellerReportedPayments)}</strong></div><div><span>Outstanding balance</span><strong>{formatINR(data.kpis.outstandingBalance)}</strong></div></div> : <UnavailableSection label="Financial totals" />}
          <Link href="/dashboard/orders" className="seller-text-link">Open order ledger <ArrowRight size={15} aria-hidden="true" /></Link>
        </SellerPanel>
        <SellerPanel title="Trends" description="Only server-supplied periods and metric definitions are shown.">
          {data?.trends.length ? <div className="seller-mini-series">{data.trends.map((series) => <div key={series.id}><span>{series.label}</span><strong>{series.points.at(-1)?.value ?? "—"}</strong><small>{series.unit === "INR" ? "INR" : series.unit === "percent" ? "%" : "count"}</small></div>)}</div> : <UnavailableSection label="Trend series" />}
          <Link href="/dashboard/analytics" className="seller-text-link">Open insights <ArrowRight size={15} aria-hidden="true" /></Link>
        </SellerPanel>
        <SellerPanel title="Funnel" description="No funnel steps or percentages are inferred.">
          {data?.funnel.length ? <ol className="seller-funnel-list">{data.funnel.map((step) => <li key={step.label}><span>{step.label}</span><strong>{step.value}</strong></li>)}</ol> : <UnavailableSection label="Funnel data" />}
        </SellerPanel>
        <SellerPanel title="Order status" description="Statuses come from the seller’s order records.">
          {data?.statusDistribution.length ? <div className="seller-status-list">{data.statusDistribution.map((item) => <div key={item.label}><SellerStatus>{item.label}</SellerStatus><strong>{item.value}</strong></div>)}</div> : <UnavailableSection label="Status counts" />}
        </SellerPanel>
      </div>
      <div className="seller-overview-grid seller-overview-bottom">
        <SellerPanel title="Products" description="Catalogue records returned for this seller." actions={<Link href="/dashboard/products" className="seller-text-link">View all <ArrowRight size={15} aria-hidden="true" /></Link>}>
          {data?.products.length ? <div className="seller-overview-products">{data.products.slice(0, 4).map((product) => <Link href={`/dashboard/products/${product.id}`} key={product.id}><span><strong>{product.name}</strong><small>{product.sku} · {product.variantCount} variants</small></span><SellerStatus tone={product.publicationStatus === "published" ? "success" : "neutral"}>{product.publicationStatus}</SellerStatus></Link>)}</div> : data ? <SellerEmpty title="No products yet" description="Add a physical product to begin your catalogue." action={<Link href="/dashboard/products/new" className="seller-button seller-button-secondary">Add product</Link>} /> : <UnavailableSection label="Product records" />}
        </SellerPanel>
        <SellerPanel title="Activity" description="A record of seller actions, not delivery or payment proof.">
          {data?.activity.length ? <ol className="seller-activity-list">{data.activity.map((event) => <li key={event.id}><span /><div><strong>{event.label}</strong><p>{event.detail}</p><small>{formatDate(event.createdAt)}</small></div></li>)}</ol> : data ? <SellerEmpty title="No activity recorded" description="New seller activity will appear here after it is recorded." /> : <UnavailableSection label="Activity" />}
        </SellerPanel>
      </div>
      <SellerPanel title="Recent order requests" description="Opening an order does not prove WhatsApp delivery, reading, or payment.">
        {data?.recentOrders.length ? <div className="seller-overview-orders">{data.recentOrders.map((order) => <Link href={`/dashboard/orders/${order.id}`} key={order.id}><span><strong>{order.reference}</strong><small>{order.customerName} · {order.itemCount} items</small></span><span>{formatINR(order.requestedTotal)}</span><SellerStatus>{order.status}</SellerStatus></Link>)}</div> : data ? <SellerEmpty title="No order requests yet" description="Customer requests will appear here when they are recorded in BEEVO." /> : <UnavailableSection label="Recent orders" />}
      </SellerPanel>
    </>
  );
}
