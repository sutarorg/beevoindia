import type { ReactNode } from "react";

export type DashboardSkeletonVariant = "overview" | "list" | "detail" | "editor" | "analytics" | "store" | "subscription" | "account";

function Lines({ count = 3 }: { count?: number }) {
  return <div className="seller-skeleton-lines">{Array.from({ length: count }, (_, index) => <span key={index} className="seller-skeleton-line" style={{ width: `${82 - index * 13}%` }} />)}</div>;
}

function Blocks({ children }: { children: ReactNode }) {
  return <div className="seller-skeleton-blocks">{children}</div>;
}

/** Static, shape-matched loading UI; no seller data or synthetic records are rendered. */
export function DashboardSkeleton({ variant, title }: { variant: DashboardSkeletonVariant; title: string }) {
  return (
    <div className="seller-skeleton-page" role="status" aria-busy="true" aria-label={`Loading ${title}`}>
      <h1 className="seller-sr-only">Loading {title}</h1>
      <span className="seller-sr-only">Loading {title}. Seller data has not been loaded.</span>
      <div className="seller-page-header"><div><span className="seller-skeleton-line seller-skeleton-long" /><span className="seller-skeleton-line seller-skeleton-title" /><Lines count={2} /></div><span className="seller-skeleton-button" /></div>
      {variant === "overview" ? <><div className="seller-kpi-grid">{[1, 2, 3, 4].map((item) => <div className="seller-kpi seller-kpi-skeleton" key={item}><Lines count={3} /></div>)}</div><div className="seller-overview-grid"><Blocks><Lines count={5} /></Blocks><Blocks><Lines count={5} /></Blocks><Blocks><Lines count={5} /></Blocks><Blocks><Lines count={5} /></Blocks></div></> : null}
      {variant === "list" ? <><div className="seller-panel"><Lines count={2} /><div className="seller-form-grid"><span className="seller-skeleton-input" /><span className="seller-skeleton-input" /></div></div><div className="seller-panel"><Lines count={2} />{[1, 2, 3, 4].map((item) => <div className="seller-skeleton-row" key={item}><span /><span /><span /></div>)}</div></> : null}
      {variant === "detail" ? <><div className="seller-detail-summary"><span /><span /><span /><span /></div><div className="seller-detail-grid"><Blocks><Lines count={7} /></Blocks><Blocks><Lines count={5} /></Blocks></div><div className="seller-panel"><Lines count={5} /></div></> : null}
      {variant === "editor" ? <div className="seller-editor-grid"><Blocks>{[1, 2, 3].map((item) => <div className="seller-panel" key={item}><Lines count={5} /><div className="seller-form-grid"><span className="seller-skeleton-input" /><span className="seller-skeleton-input" /></div></div>)}</Blocks><Blocks><div className="seller-panel"><Lines count={7} /><span className="seller-skeleton-button" /></div></Blocks></div> : null}
      {variant === "analytics" ? <><div className="seller-panel"><div className="seller-form-grid"><span className="seller-skeleton-input" /><span className="seller-skeleton-input" /><span className="seller-skeleton-input" /></div></div><div className="seller-kpi-grid">{[1, 2, 3].map((item) => <div className="seller-kpi seller-kpi-skeleton" key={item}><Lines count={3} /></div>)}</div><div className="seller-panel"><div className="seller-chart-skeleton"><span className="seller-skeleton-line seller-skeleton-long" /><span className="seller-skeleton-line seller-skeleton-long" /></div></div></> : null}
      {variant === "store" || variant === "subscription" || variant === "account" ? <><div className="seller-panel"><Lines count={5} /></div><div className="seller-control-grid">{[1, 2, 3, 4].map((item) => <div className="seller-panel seller-kpi-skeleton" key={item}><Lines count={3} /></div>)}</div></> : null}
    </div>
  );
}
