"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import type { SellerAnalytics, SellerMetricSeries } from "@/lib/seller/contracts";
import { DashboardPageHeader, SellerEmpty, SellerError, SellerPanel, SellerSelect, SellerStatus, formatINR } from "./primitives";
import { useSellerResource } from "./resource";

export type AnalyticsView = "overview" | "sales" | "traffic" | "products" | "conversion";

const viewCopy: Record<AnalyticsView, { title: string; description: string }> = {
  overview: { title: "Insights overview", description: "Operational and analytical seller data, separated by metric and period." },
  sales: { title: "Sales", description: "Order requests and seller-reported amounts. Requested value is not unqualified revenue." },
  traffic: { title: "Traffic", description: "Visitors, sessions, and events remain separate. Daily unique visitors are never summed." },
  products: { title: "Product insights", description: "Only product records and metrics returned by the seller API are shown." },
  conversion: { title: "Conversion", description: "Funnel steps and rates come only from server-supplied events; none are inferred here." },
};

const metricOptions: Record<AnalyticsView, Array<{ value: string; label: string; definition: string }>> = {
  overview: [{ value: "orderRequests", label: "Order requests", definition: "Count of customer order requests recorded in BEEVO; not confirmed sales." }, { value: "requestedOrderValue", label: "Requested order value", definition: "Sum of requested item values in INR; not BEEVO-verified revenue." }, { value: "sellerReportedPayments", label: "Seller-reported payments", definition: "Amounts recorded by the seller; not verified by BEEVO." }],
  sales: [{ value: "orderRequests", label: "Order requests", definition: "Count of customer order requests recorded in BEEVO; not confirmed sales." }, { value: "requestedOrderValue", label: "Requested order value", definition: "Sum of requested item values in INR; not unqualified revenue." }, { value: "sellerReportedPayments", label: "Seller-reported payments", definition: "Amounts recorded by the seller; subscription receipts are separate." }],
  traffic: [{ value: "visitors", label: "Unique visitors", definition: "Unique visitors for the selected period, as returned by the API; daily uniques are not added." }, { value: "sessions", label: "Sessions", definition: "Sessions are a separate measure and are not unique visitors." }, { value: "events", label: "Events", definition: "Server-defined events; no conversion event is invented by this screen." }],
  products: [{ value: "orderRequests", label: "Product order requests", definition: "Order-request count associated with returned product records." }, { value: "requestedOrderValue", label: "Requested product value", definition: "Requested INR value associated with returned product records; not verified revenue." }],
  conversion: [{ value: "conversionRate", label: "Conversion rate", definition: "Only a server-supplied rate for the selected period and metric definition." }, { value: "orderRequests", label: "Order requests", definition: "Count of recorded customer requests; not a proven conversion event." }],
};

function metricValue(value: number | undefined, unit: SellerMetricSeries["unit"] = "count") {
  if (value === undefined) return "—";
  if (unit === "INR") return formatINR(value);
  if (unit === "percent") return `${value.toLocaleString("en-IN")}%`;
  return value.toLocaleString("en-IN");
}

function MetricCard({ label, value, unit, note, icon }: { label: string; value: number | undefined; unit?: SellerMetricSeries["unit"]; note: string; icon: ReactNode }) {
  return <div className="seller-kpi"><span className="seller-kpi-icon">{icon}</span><div><span>{label}</span><strong>{metricValue(value, unit)}</strong><p>{note}</p></div></div>;
}

function TrendChart({ series, period, timezone, definition }: { series: SellerMetricSeries; period: string; timezone: string; definition: string }) {
  const maximum = Math.max(0, ...series.points.map((point) => point.value));
  return <figure className="seller-chart"><figcaption><strong>{series.label}</strong><span>{definition} · {period} · {timezone}</span></figcaption><div className="seller-chart-bars" aria-hidden="true">{series.points.map((point, index) => <div className="seller-chart-bar" key={`${point.label}-${index}`} title={`${point.label}: ${metricValue(point.value, series.unit)}`}><span style={{ height: maximum ? `${Math.max(4, (point.value / maximum) * 100)}%` : "4%" }} /><small>{point.label}</small></div>)}</div><div className="seller-chart-table"><table><caption>{series.label} text alternative for {period} in {timezone}</caption><thead><tr><th scope="col">Period</th><th scope="col">Value</th></tr></thead><tbody>{series.points.map((point, index) => <tr key={`${point.label}-${index}`}><th scope="row">{point.label}</th><td>{metricValue(point.value, series.unit)}</td></tr>)}</tbody></table></div></figure>;
}

function AnalyticsContent({ data, view, period, timezone, metric }: { data: SellerAnalytics; view: AnalyticsView; period: string; timezone: string; metric: string }) {
  const definition = metricOptions[view].find((option) => option.value === metric)?.definition ?? "Server-defined metric";
  const hasMetrics = Object.values(data.metrics).some((value) => value !== undefined);
  const isEmpty = !hasMetrics && !data.trends.length && !data.funnel.length && !data.statusDistribution.length && !data.bestProducts.length && !data.weekdayActivity.length;
  if (isEmpty) return <SellerEmpty title="No insights for this period" description="The API returned no metrics, trends, funnel steps, products, or activity for this selection. Try another period; no values are estimated." />;
  const showSales = view === "overview" || view === "sales";
  const showTraffic = view === "overview" || view === "traffic";
  return <>
    <div className="seller-kpi-grid">
      {showSales ? <><MetricCard label="Order requests" value={data.metrics.orderRequests} note="Recorded requests, not sales" icon={<span aria-hidden="true">↗</span>} /><MetricCard label="Requested order value" value={data.metrics.requestedOrderValue} unit="INR" note="Not unqualified revenue" icon={<span aria-hidden="true">₹</span>} /><MetricCard label="Seller-reported payments" value={data.metrics.sellerRecordedPayments} unit="INR" note="Recorded by seller" icon={<span aria-hidden="true">₹</span>} /></> : null}
      {showTraffic ? <><MetricCard label="Visitors" value={data.metrics.visitors} note="Period unique, not a sum of daily uniques" icon={<span aria-hidden="true">●</span>} /><MetricCard label="Sessions" value={data.metrics.sessions} note="Separate from visitors" icon={<span aria-hidden="true">↻</span>} /><MetricCard label="Events" value={data.metrics.events} note="Server-defined events only" icon={<span aria-hidden="true">✦</span>} /></> : null}
      {view === "products" ? <MetricCard label="Products with requests" value={data.bestProducts.length} note="Returned product records only" icon={<span aria-hidden="true">▦</span>} /> : null}
      {view === "conversion" ? <MetricCard label="Funnel steps" value={data.funnel.length} note="Only server-supplied steps" icon={<span aria-hidden="true">≡</span>} /> : null}
    </div>
    {data.trends.length ? <SellerPanel title="Trend" description={`${definition} · Period: ${period} · Timezone: ${timezone}`}><div className="seller-chart-grid">{data.trends.map((series) => <TrendChart key={series.id} series={series} period={period} timezone={timezone} definition={definition} />)}</div></SellerPanel> : null}
    {data.funnel.length ? <SellerPanel title="Funnel" description="Steps and values are returned by the API. No percentages or missing steps are fabricated."><ol className="seller-funnel-list">{data.funnel.map((step) => <li key={step.label}><span>{step.label}</span><strong>{step.value.toLocaleString("en-IN")}</strong></li>)}</ol></SellerPanel> : null}
    {data.statusDistribution.length ? <SellerPanel title="Order status" description="Status counts from the selected seller records."><div className="seller-status-list">{data.statusDistribution.map((item) => <div key={item.label}><SellerStatus>{item.label}</SellerStatus><strong>{item.value.toLocaleString("en-IN")}</strong></div>)}</div></SellerPanel> : null}
    {data.bestProducts.length ? <SellerPanel title="Products" description="Requested values are not verified revenue."><div className="seller-overview-products">{data.bestProducts.map((product) => <Link href={`/dashboard/products/${product.id}`} key={product.id}><span><strong>{product.name}</strong><small>{product.orderCount} order requests · {formatINR(product.requestedValue)} requested</small></span><ArrowIcon /></Link>)}</div></SellerPanel> : null}
    {data.weekdayActivity.length ? <SellerPanel title="Activity" description="Counts are shown exactly as returned; no daily unique visitors are added."><div className="seller-mini-series">{data.weekdayActivity.map((point, index) => <div key={`${point.label}-${index}`}><span>{point.label}</span><strong>{point.value.toLocaleString("en-IN")}</strong><small>count</small></div>)}</div></SellerPanel> : null}
  </>;
}

function ArrowIcon() { return <span aria-hidden="true">→</span>; }

export function AnalyticsWorkspace({ view }: { view: AnalyticsView }) {
  const [period, setPeriod] = useState("30d");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [metric, setMetric] = useState(metricOptions[view][0].value);
  const endpoint = view === "overview" ? "/api/seller/analytics" : `/api/seller/analytics/${view}`;
  const resource = useSellerResource<SellerAnalytics>(`${endpoint}?period=${encodeURIComponent(period)}&timezone=${encodeURIComponent(timezone)}&metric=${encodeURIComponent(metric)}`);
  const copy = viewCopy[view];
  return <>
    <DashboardPageHeader eyebrow="Insights" title={copy.title} description={copy.description} />
    <SellerPanel title="Report controls" description="Charts require a period, timezone, and metric definition. Text tables are the accessible alternative."><div className="seller-report-controls"><SellerSelect label="Period" name={`analytics-period-${view}`} value={period} onChange={setPeriod} options={[{ value: "7d", label: "Last 7 days" }, { value: "30d", label: "Last 30 days" }, { value: "90d", label: "Last 90 days" }]} /><SellerSelect label="Timezone" name={`analytics-timezone-${view}`} value={timezone} onChange={setTimezone} options={[{ value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" }, { value: "UTC", label: "UTC" }]} /><SellerSelect label="Metric" name={`analytics-metric-${view}`} value={metric} onChange={setMetric} options={metricOptions[view].map(({ value, label }) => ({ value, label }))} /></div><p className="seller-metric-definition"><strong>Metric definition:</strong> {metricOptions[view].find((option) => option.value === metric)?.definition}</p></SellerPanel>
    {resource.status === "loading" ? <div className="seller-chart-skeleton" role="status"><span className="seller-skeleton-line seller-skeleton-long" /><span className="seller-skeleton-line seller-skeleton-long" /><p>Loading report…</p></div> : resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : <AnalyticsContent data={resource.data} view={view} period={period} timezone={timezone} metric={metric} />}
    <nav className="seller-insights-nav" aria-label="Insights sections">{(["overview", "sales", "traffic", "products", "conversion"] as AnalyticsView[]).map((item) => <Link key={item} href={item === "overview" ? "/dashboard/analytics" : `/dashboard/analytics/${item}`} className={view === item ? "is-active" : ""} aria-current={view === item ? "page" : undefined}>{viewCopy[item].title.replace("Insights ", "")}</Link>)}</nav>
  </>;
}
