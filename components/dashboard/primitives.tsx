import type { ReactNode } from "react";
import { ArrowRight, ChevronLeft, CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { IntegrationFailure } from "@/lib/auth/contracts";
import { cn } from "@/lib/utils";

export function DashboardPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="seller-page-header">
      <div>
        <p className="seller-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="seller-page-description">{description}</p>
      </div>
      {actions ? <div className="seller-page-actions">{actions}</div> : null}
    </div>
  );
}

export function SellerPanel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("seller-panel", className)} aria-label={title}>
      {title || description || actions ? (
        <div className="seller-panel-header">
          <div>
            {title ? <h2>{title}</h2> : null}
            {description ? <p>{description}</p> : null}
          </div>
          {actions ? <div className="seller-panel-actions">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function SellerField({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  hint,
  min,
  max,
  step,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  step?: number | string;
  autoComplete?: string;
}) {
  const id = `seller-field-${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  return (
    <div className="seller-field">
      <label htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        autoComplete={autoComplete}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint ? <p className="seller-field-hint" id={`${id}-hint`}>{hint}</p> : null}
    </div>
  );
}

export function SellerTextArea({
  label,
  name,
  value,
  onChange,
  placeholder,
  required = false,
  rows = 4,
  hint,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  hint?: string;
}) {
  const id = `seller-field-${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  return (
    <div className="seller-field">
      <label htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
      <textarea id={id} name={name} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} required={required} rows={rows} aria-describedby={hint ? `${id}-hint` : undefined} />
      {hint ? <p className="seller-field-hint" id={`${id}-hint`}>{hint}</p> : null}
    </div>
  );
}

export function SellerSelect({
  label,
  name,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
  hint,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
}) {
  const id = `seller-field-${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  return (
    <div className="seller-field">
      <label htmlFor={id}>{label}{required ? <span aria-hidden="true"> *</span> : null}</label>
      <select id={id} name={name} value={value} onChange={(event) => onChange(event.target.value)} required={required} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {hint ? <p className="seller-field-hint" id={`${id}-hint`}>{hint}</p> : null}
    </div>
  );
}

export function SellerCheckbox({
  label,
  name,
  checked,
  onChange,
  hint,
  disabled = false,
}: {
  label: string;
  name: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  const id = `seller-field-${name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  return (
    <div className="seller-checkbox">
      <input id={id} name={name} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} />
      <div><label htmlFor={id}>{label}</label>{hint ? <p>{hint}</p> : null}</div>
    </div>
  );
}

export function SellerStatus({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" | "error" | "lime" }) {
  return <span className={cn("seller-status", `seller-status-${tone}`)}>{children}</span>;
}

export function SellerError({ error, onRetry }: { error: IntegrationFailure | null; onRetry?: () => void }) {
  const unavailable = error?.code === "not_configured";
  return (
    <div className="seller-state seller-state-error" role="alert">
      <CircleAlert size={22} aria-hidden="true" />
      <div>
        <h2>{unavailable ? "Seller data is not connected yet" : "This information could not be loaded"}</h2>
        <p>{error?.message ?? "The seller service did not return a usable response. No records were changed."}</p>
        {error?.code ? <span className="seller-state-code">Status: {error.code}</span> : null}
        {onRetry ? <button type="button" className="seller-button seller-button-secondary" onClick={onRetry}><ArrowRight size={16} aria-hidden="true" />Try again</button> : null}
      </div>
    </div>
  );
}

export function SellerEmpty({ title = "Nothing here yet", description, action }: { title?: string; description: string; action?: ReactNode }) {
  return (
    <div className="seller-state seller-state-empty">
      <Inbox size={25} aria-hidden="true" />
      <div><h2>{title}</h2><p>{description}</p>{action ? <div className="seller-state-action">{action}</div> : null}</div>
    </div>
  );
}

export function SellerLoading({ label = "Loading seller information" }: { label?: string }) {
  return <div className="seller-loading" role="status"><LoaderCircle className="seller-spinner" size={21} aria-hidden="true" /><span>{label}…</span></div>;
}

export function SellerBackLink({ href, label = "Back" }: { href: string; label?: string }) {
  return <Link href={href} className="seller-back-link"><ChevronLeft size={16} aria-hidden="true" />{label}</Link>;
}

export function SellerButtonLink({ href, children, variant = "primary", external = false }: { href: string; children: ReactNode; variant?: "primary" | "secondary" | "lime"; external?: boolean }) {
  const className = `seller-button seller-button-${variant}`;
  if (external) return <a href={href} className={className} target="_blank" rel="noreferrer">{children}</a>;
  return <Link href={href} className={className}>{children}</Link>;
}

export function SellerPagination({
  page,
  totalPages,
  onPage,
  total,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  total: number;
}) {
  if (totalPages <= 1) return <p className="seller-pagination-summary">{total} {total === 1 ? "record" : "records"}</p>;
  return (
    <nav className="seller-pagination" aria-label="Pagination">
      <button type="button" className="seller-button seller-button-secondary" onClick={() => onPage(page - 1)} disabled={page <= 1}><ChevronLeft size={16} aria-hidden="true" />Previous</button>
      <span>Page {page} of {totalPages}</span>
      <button type="button" className="seller-button seller-button-secondary" onClick={() => onPage(page + 1)} disabled={page >= totalPages}>Next<ArrowRight size={16} aria-hidden="true" /></button>
    </nav>
  );
}

export function formatINR(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

export function formatDate(value: string | null) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(date);
}
