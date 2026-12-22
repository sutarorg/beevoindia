"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { ExternalLink, MessageCircle, RefreshCw } from "lucide-react";
import type { SellerList, SellerOrder, SellerOrderListItem, SellerOrderStatus, SellerPayment } from "@/lib/seller/contracts";
import { DashboardPageHeader, SellerBackLink, SellerButtonLink, SellerEmpty, SellerError, SellerField, SellerLoading, SellerPanel, SellerPagination, SellerSelect, SellerStatus, SellerTextArea, formatDate, formatINR } from "./primitives";
import { ResourceBoundary, useSellerResource } from "./resource";
import { MutationNotice, SubmitButton, useSellerMutation } from "./common-client";

const statusOptions: Array<{ value: SellerOrderStatus | ""; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "new", label: "New" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const transitions: Record<SellerOrderStatus, SellerOrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

function statusTone(status: SellerOrderStatus) {
  if (status === "completed") return "success" as const;
  if (status === "cancelled") return "error" as const;
  if (status === "new") return "lime" as const;
  return "neutral" as const;
}

function OrderCards({ orders }: { orders: SellerOrderListItem[] }) {
  return <div className="seller-mobile-cards">{orders.map((order) => <Link href={`/dashboard/orders/${order.id}`} className="seller-order-card" key={order.id}><div><strong>{order.reference}</strong><SellerStatus tone={statusTone(order.status)}>{order.status}</SellerStatus></div><p>{order.customerName} · {order.phone}</p><dl><div><dt>Items</dt><dd>{order.itemCount}</dd></div><div><dt>Requested</dt><dd>{formatINR(order.requestedTotal)}</dd></div><div><dt>Seller-reported</dt><dd>{formatINR(order.sellerReportedAmount)}</dd></div></dl><span>View order <ExternalLink size={14} aria-hidden="true" /></span></Link>)}</div>;
}

export function OrderBrowser() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (search) params.set("search", search);
  if (status) params.set("status", status);
  const resource = useSellerResource<SellerList<SellerOrderListItem>>(`/api/seller/orders?${params.toString()}`);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function clearFilters() {
    setSearchInput(""); setSearch(""); setStatus(""); setPage(1);
  }

  return (
    <>
      <DashboardPageHeader eyebrow="Orders" title="Order requests" description="Review customer snapshots, continue conversations on WhatsApp, and keep seller-reported payments separate." />
      <SellerPanel title="Find orders" description="Search and filters are sent to the paginated seller endpoint.">
        <form className="seller-filter-form" onSubmit={submitSearch}>
          <SellerField label="Search orders" name="order-search" value={searchInput} onChange={setSearchInput} placeholder="Reference, customer, or phone" />
          <SellerSelect label="Status" name="order-status" value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={statusOptions} />
          <div className="seller-filter-actions"><SubmitButton pending={resource.status === "loading"}><RefreshCw size={16} aria-hidden="true" />Apply filters</SubmitButton><button type="button" className="seller-button seller-button-secondary" onClick={clearFilters}>Clear filters</button></div>
        </form>
      </SellerPanel>
      <ResourceBoundary resource={resource} loadingLabel="Loading order requests">
        {(result) => result.items.length === 0 ? <SellerEmpty title="No orders match these filters" description="The server returned no order requests for this query. Try another search or clear the filters." action={<button type="button" className="seller-button seller-button-secondary" onClick={clearFilters}>Clear filters</button>} /> : <>
          <SellerPanel title="Order requests" description={`${result.pagination.total} records · requested value is not confirmed revenue`}>
            <div className="seller-table-wrap">
              <table className="seller-table seller-desktop-table"><caption>Order requests for this seller</caption><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Items</th><th scope="col">Requested value</th><th scope="col">Seller-reported</th><th scope="col">Status</th><th scope="col"><span className="seller-sr-only">Actions</span></th></tr></thead><tbody>{result.items.map((order) => <tr key={order.id}><td><Link href={`/dashboard/orders/${order.id}`}><strong>{order.reference}</strong></Link><small>{formatDate(order.createdAt)}</small></td><td>{order.customerName}<small>{order.phone}</small></td><td>{order.itemCount}</td><td>{formatINR(order.requestedTotal)}</td><td>{formatINR(order.sellerReportedAmount)}</td><td><SellerStatus tone={statusTone(order.status)}>{order.status}</SellerStatus></td><td><Link href={`/dashboard/orders/${order.id}`} className="seller-text-link">View</Link></td></tr>)}</tbody></table>
            </div>
            <OrderCards orders={result.items} />
          </SellerPanel>
          <SellerPagination page={result.pagination.page} totalPages={result.pagination.totalPages} total={result.pagination.total} onPage={setPage} />
        </>}
      </ResourceBoundary>
    </>
  );
}

function PaymentLedger({ order }: { order: SellerOrder }) {
  return <SellerPanel title="Seller-reported payment ledger" description="Recorded by seller. BEEVO does not collect or verify these payments; subscription receipts are separate.">
    {order.payments.length ? <div className="seller-table-wrap"><table className="seller-table"><caption>Seller-reported payments for {order.reference}</caption><thead><tr><th scope="col">Date</th><th scope="col">Method</th><th scope="col">Amount</th><th scope="col">Note</th><th scope="col">Recorded</th></tr></thead><tbody>{order.payments.map((payment) => <tr key={payment.id}><td>{formatDate(payment.date)}</td><td>{payment.method.replace("_", " ")}</td><td>{formatINR(payment.amount)}</td><td>{payment.note || "No note"}</td><td>{formatDate(payment.recordedAt)}</td></tr>)}</tbody></table></div> : <SellerEmpty title="No seller-reported payments" description="Payments entered by the seller will appear here after server confirmation." />}
    <p className="seller-fine-print">Requested order value is not BEEVO-verified revenue. Opening WhatsApp does not prove sending, delivery, or reading.</p>
  </SellerPanel>;
}

function OrderItems({ order }: { order: SellerOrder }) {
  return <SellerPanel title="Item snapshot" description="Product, variant, quantity, and price captured with this request.">
    <div className="seller-table-wrap"><table className="seller-table"><caption>Items in order request {order.reference}</caption><thead><tr><th scope="col">Product</th><th scope="col">Variant</th><th scope="col">Qty</th><th scope="col">Unit price</th><th scope="col">Line total</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.id}><td><strong>{item.productName}</strong></td><td>{item.variantLabel ?? "No variant selected"}</td><td>{item.quantity}</td><td>{formatINR(item.unitPrice)}</td><td>{formatINR(item.lineTotal)}</td></tr>)}</tbody></table></div>
  </SellerPanel>;
}

function OrderTimeline({ order }: { order: SellerOrder }) {
  return <SellerPanel title="Status timeline" description="Status events are recorded by the seller workspace.">
    <ol className="seller-timeline">{order.statusHistory.map((event) => <li key={event.id}><span /><div><SellerStatus tone={statusTone(event.status)}>{event.status}</SellerStatus><p>{event.note || "Status recorded"}</p><small>{formatDate(event.createdAt)}</small></div></li>)}</ol>
  </SellerPanel>;
}

function WhatsAppHandoff({ order }: { order: SellerOrder }) {
  const phone = order.phone.replace(/\D/g, "");
  if (!phone) return <p className="seller-fine-print">A valid customer phone number is required before a WhatsApp handoff can be created.</p>;
  return <div className="seller-whatsapp"><MessageCircle size={20} aria-hidden="true" /><div><strong>Continue on WhatsApp</strong><p>Open WhatsApp and use the saved order snapshot manually. Customer details are not placed in the URL. Opening does not confirm sending, delivery, reading, or payment.</p><a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="seller-button seller-button-secondary">Open WhatsApp<ExternalLink size={15} aria-hidden="true" /></a></div></div>;
}

function PaymentForm({ order, onChanged }: { order: SellerOrder; onChanged: () => void }) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [validationError, setValidationError] = useState("");
  const mutation = useSellerMutation<SellerPayment>(`/api/seller/orders/${order.id}/payments`, "POST", (data) => typeof data.id === "string" && data.id.length > 0 && data.amount === Number(amount));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!amount || !Number.isFinite(numericAmount) || numericAmount <= 0 || !date) {
      setValidationError("Enter a positive INR amount and payment date. No payment was recorded.");
      return;
    }
    setValidationError("");
    const result = await mutation.mutate({ amount: numericAmount, method, date, note });
    if (result.ok) { setAmount(""); setNote(""); setDate(""); onChanged(); }
  }

  return <SellerPanel title="Record a payment" description="Seller-reported only. Retry reuses the same idempotency key until the server confirms the entry." className="seller-payment-form" >
    <form onSubmit={submit}>
      <div className="seller-form-grid"><SellerField label="Amount (INR)" name={`payment-amount-${order.id}`} type="number" min={0.01} step="0.01" required value={amount} onChange={setAmount} /><SellerSelect label="Method" name={`payment-method-${order.id}`} value={method} onChange={setMethod} options={[{ value: "cash", label: "Cash" }, { value: "upi", label: "UPI" }, { value: "bank_transfer", label: "Bank transfer" }, { value: "other", label: "Other" }]} /><SellerField label="Payment date" name={`payment-date-${order.id}`} type="date" required value={date} onChange={setDate} /></div>
      <SellerTextArea label="Note" name={`payment-note-${order.id}`} value={note} onChange={setNote} placeholder="Reference or seller note" hint="Do not enter card numbers, UPI PINs, or other payment credentials." />
      {validationError ? <p className="seller-field-error" role="alert">{validationError}</p> : null}<MutationNotice state={mutation} /><div className="seller-form-actions"><SubmitButton pending={mutation.status === "pending"}>Record seller-reported payment</SubmitButton>{mutation.status === "error" ? <span className="seller-idempotency">Idempotency-Key is attached; retry safely.</span> : null}</div>
    </form>
  </SellerPanel>;
}

function StatusForm({ order, onChanged }: { order: SellerOrder; onChanged: () => void }) {
  const allowed = transitions[order.status];
  const [status, setStatus] = useState<SellerOrderStatus>(allowed[0] ?? order.status);
  const [note, setNote] = useState("");
  const mutation = useSellerMutation<SellerOrder>(`/api/seller/orders/${order.id}/status`, "PATCH", (data) => data.id === order.id && data.status === status);
  if (!allowed.length) return <SellerPanel title="Status" description={`This order is ${order.status}; no further transition is allowed.`}><p className="seller-fine-print">The server must define any reopening or correction workflow.</p></SellerPanel>;
  async function submit(event: FormEvent) { event.preventDefault(); const result = await mutation.mutate({ status, note }); if (result.ok) { setNote(""); onChanged(); } }
  return <SellerPanel title="Update status" description="Only valid transitions from the current status are offered.">{order.status === "new" ? <p className="seller-fine-print">An unconfirmed request may expire and its reserved stock may be released after 24 hours. If it has expired, contact the customer to place a new request.</p> : null}<form onSubmit={submit}><SellerSelect label="New status" name={`status-${order.id}`} value={status} onChange={(value) => setStatus(value as SellerOrderStatus)} options={allowed.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} /><SellerTextArea label="Status note" name={`status-note-${order.id}`} value={note} onChange={setNote} placeholder="What happened?" /><MutationNotice state={mutation} /><SubmitButton pending={mutation.status === "pending"}>Save status</SubmitButton></form></SellerPanel>;
}

function OrderDetail({ order, onChanged }: { order: SellerOrder; onChanged: () => void }) {
  return <>
    <DashboardPageHeader eyebrow="Order request" title={order.reference} description={`${order.customerName} · created ${formatDate(order.createdAt)}`} actions={<><SellerButtonLink href={`/dashboard/orders/${order.id}/edit`} variant="secondary">Edit order</SellerButtonLink><SellerButtonLink href={`/dashboard/orders`} variant="secondary">All orders</SellerButtonLink></>} />
    <div className="seller-detail-summary"><div><span>Requested order value</span><strong>{formatINR(order.requestedTotal)}</strong><small>Not unqualified revenue</small></div><div><span>Seller-reported payments</span><strong>{formatINR(order.sellerReportedAmount)}</strong><small>Recorded by seller</small></div><div><span>Outstanding balance</span><strong>{formatINR(order.outstandingBalance)}</strong><small>Requested value less reported payments</small></div><SellerStatus tone={statusTone(order.status)}>{order.status}</SellerStatus></div>
    <div className="seller-detail-grid"><div><SellerPanel title="Customer snapshot" description="Details captured with the order request."><dl className="seller-definition-list"><div><dt>Name</dt><dd>{order.customerName}</dd></div><div><dt>Phone</dt><dd>{order.phone}</dd></div><div><dt>Email</dt><dd>{order.email ?? "Not provided"}</dd></div><div><dt>Delivery address</dt><dd>{order.deliveryAddress}</dd></div><div><dt>Customer note</dt><dd>{order.notes || "No note"}</dd></div></dl></SellerPanel><OrderItems order={order} /><OrderTimeline order={order} /></div><div><WhatsAppHandoff order={order} /><PaymentLedger order={order} /></div></div>
    <PaymentForm order={order} onChanged={onChanged} />
  </>;
}

function OrderEdit({ order, onChanged }: { order: SellerOrder; onChanged: () => void }) {
  return <><DashboardPageHeader eyebrow="Edit order" title={`Edit ${order.reference}`} description="Update valid statuses and record seller-reported payments without changing the customer snapshot." actions={<SellerButtonLink href={`/dashboard/orders/${order.id}`} variant="secondary">View order</SellerButtonLink>} /><div className="seller-detail-grid"><div><StatusForm order={order} onChanged={onChanged} /><OrderTimeline order={order} /></div><div><SellerPanel title="Customer and address snapshot" description="These values are preserved from the request."><dl className="seller-definition-list"><div><dt>Customer</dt><dd>{order.customerName}</dd></div><div><dt>Phone</dt><dd>{order.phone}</dd></div><div><dt>Address</dt><dd>{order.deliveryAddress}</dd></div></dl></SellerPanel><WhatsAppHandoff order={order} /></div></div><OrderItems order={order} /><PaymentLedger order={order} /><PaymentForm order={order} onChanged={onChanged} /></>;
}

export function OrderWorkspace({ id, edit = false }: { id: string; edit?: boolean }) {
  const resource = useSellerResource<SellerOrder>(`/api/seller/orders/${encodeURIComponent(id)}`);
  if (resource.status === "loading") return <><SellerBackLink href="/dashboard/orders" label="Back to orders" /><DashboardPageHeader eyebrow="Orders" title={edit ? "Edit order" : "Order request"} description="Loading the owner-only order record." /><SellerLoading label="Loading order record" /></>;
  if (resource.status === "error") return <><SellerBackLink href="/dashboard/orders" label="Back to orders" /><DashboardPageHeader eyebrow="Orders" title={edit ? "Edit order" : "Order request"} description="This record is not available yet." /><SellerError error={resource.error} onRetry={resource.retry} /></>;
  return <ResourceBoundary resource={resource} loadingLabel="Loading order">{(order) => <OrderDetailOrEdit order={order} edit={edit} onChanged={resource.retry} />}</ResourceBoundary>;
}

function OrderDetailOrEdit({ order, edit, onChanged }: { order: SellerOrder; edit: boolean; onChanged: () => void }) {
  return edit ? <OrderEdit order={order} onChanged={onChanged} /> : <OrderDetail order={order} onChanged={onChanged} />;
}
