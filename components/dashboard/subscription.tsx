"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";
import { Check, RefreshCw } from "lucide-react";
import type { PaymentStatusResult, RazorpayPaymentCallback, SubscriptionOrder } from "@/lib/auth/contracts";
import type { PlanId } from "@/lib/site";
import type { SellerList, SellerSubscription, SellerSubscriptionReceipt } from "@/lib/seller/contracts";
import { formatPrice, planFeatures, plans } from "@/lib/site";
import { openRazorpayCheckout } from "@/lib/integrations/razorpay";
import { sellerGet, sellerSend } from "@/lib/seller/client";
import { DashboardPageHeader, SellerBackLink, SellerButtonLink, SellerEmpty, SellerError, SellerLoading, SellerPanel, SellerPagination, SellerStatus } from "./primitives";
import { useSellerResource } from "./resource";
import { MutationNotice, useSellerMutation } from "./common-client";

function validPlan(value: string | undefined): value is PlanId {
  return plans.some((plan) => plan.id === value);
}

function isSubscriptionOrder(value: SubscriptionOrder | null | undefined): value is SubscriptionOrder {
  return Boolean(value && typeof value.orderId === "string" && value.orderId && value.checkout && value.checkout.orderId === value.orderId && typeof value.checkout.key === "string" && value.checkout.key && Number.isInteger(value.checkout.amount) && value.checkout.amount > 0 && value.checkout.currency === "INR" && typeof value.checkout.description === "string");
}

function isPaymentStatusResult(value: PaymentStatusResult | null | undefined): value is PaymentStatusResult {
  return Boolean(value && typeof value.orderId === "string" && value.orderId &&
    (value.status === "verified" || value.status === "pending" || value.status === "failed" || value.status === "reconciliation") &&
    (value.entitlement === "active" || value.entitlement === "none"));
}

export function SubscriptionOverview() {
  const resource = useSellerResource<SellerSubscription>("/api/seller/subscription");
  return <>
    <DashboardPageHeader eyebrow="Settings" title="Subscription" description="BEEVO subscription access is separate from seller-customer order payments. Renewal is manual." actions={<SellerButtonLink href="/dashboard/subscription/plans" variant="secondary">View fixed plans</SellerButtonLink>} />
    {resource.status === "loading" ? <SellerLoading label="Loading subscription status" /> : resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : <SellerPanel title="Current subscription" description="Activation requires a confirmed server result; a browser callback is not proof of payment."><div className="seller-subscription-summary"><div><span>Status</span><SellerStatus tone={resource.data.status === "active" || resource.data.status === "manual_grant" ? "success" : resource.data.status === "failed" ? "error" : "warning"}>{resource.data.status}</SellerStatus></div><div><span>Plan</span><strong>{resource.data.planId ? plans.find((plan) => plan.id === resource.data.planId)?.term : "No plan selected"}</strong></div><div><span>Expires</span><strong>{resource.data.expiresAt ? new Date(resource.data.expiresAt).toLocaleDateString("en-IN") : "Not available"}</strong></div><div><span>Account access</span><strong>{resource.data.access === "active" ? "Active" : "Available with limited commerce access"}</strong></div></div><p className="seller-fine-print">If commerce entitlement expires, account, security, and store-settings access remain available. Commerce features may be restricted until manual renewal is confirmed.</p></SellerPanel>}
    <div className="seller-control-grid"><Link href="/dashboard/subscription/payment" className="seller-control-card"><div><h2>Payment</h2><p>Create a server-owned Razorpay order for a fixed term.</p></div></Link><Link href="/dashboard/subscription/renew" className="seller-control-card"><div><h2>Manual renewal</h2><p>Review the current term and start a new fixed-term payment.</p></div></Link><Link href="/dashboard/subscription/history" className="seller-control-card"><div><h2>History</h2><p>Review server-confirmed subscription receipts only.</p></div></Link></div>
  </>;
}

export function SubscriptionPlans() {
  return <><DashboardPageHeader eyebrow="Settings" title="Fixed subscription plans" description="Exactly three fixed terms with identical features. There is no free plan or trial; renewal is manual." /><div className="seller-plan-grid">{plans.map((plan) => <article className="seller-plan-card" key={plan.id}><p className="seller-eyebrow">BEEVO subscription</p><h2>{formatPrice(plan.price)}<span> / {plan.term}</span></h2><p>{plan.description}</p><ul>{planFeatures.map((feature) => <li key={feature}><Check size={15} aria-hidden="true" />{feature}</li>)}</ul><SellerButtonLink href={`/dashboard/subscription/payment?plan=${plan.id}`}>Choose {plan.term}</SellerButtonLink></article>)}</div><SellerPanel title="Payment boundary" description="Razorpay is only for BEEVO subscriptions."><p>Customer product orders are handed off to WhatsApp and are never checked out through Razorpay. The server owns plan lookup, amount, currency, signature verification, and entitlement.</p></SellerPanel></>;
}

function PaymentNotice({ tone, title, children }: { tone: "info" | "success" | "error" | "warning"; title: string; children: ReactNode }) {
  return <div className={`seller-mutation seller-mutation-${tone}`} role={tone === "error" ? "alert" : "status"}><strong>{title}</strong><p>{children}</p></div>;
}

export function SubscriptionPaymentWorkspace({ planId: requestedPlan, renewal = false }: { planId?: string; renewal?: boolean }) {
  const planId = validPlan(requestedPlan) ? requestedPlan : undefined;
  const plan = plans.find((item) => item.id === planId);
  const orderMutation = useSellerMutation<SubscriptionOrder>("/api/seller/subscription/payment/order", "POST", isSubscriptionOrder);
  const [order, setOrder] = useState<SubscriptionOrder | null>(null);
  const [view, setView] = useState<"idle" | "pending" | "verifying" | "verified" | "failed" | "reconciliation">("idle");
  const [notice, setNotice] = useState<{ tone: "info" | "success" | "error" | "warning"; title: string; message: string } | null>(null);

  async function checkStatus(orderId: string) {
    setView("verifying"); setNotice(null);
    const result = await sellerGet<PaymentStatusResult>(`/api/seller/subscription/payment/status?orderId=${encodeURIComponent(orderId)}`);
    if (!result.ok || !isPaymentStatusResult(result.data) || result.data.orderId !== orderId) { setView("reconciliation"); setNotice({ tone: "warning", title: "Status needs review", message: "The server could not confirm this order. Do not create a duplicate payment; retry the status check or contact support." }); return; }
    if (result.data.status === "verified" && result.data.entitlement === "active") { setView("verified"); setNotice({ tone: "success", title: "Subscription verified", message: "The server confirmed the fixed-term subscription. Account access remains available." }); }
    else if (result.data.status === "pending" || result.data.status === "reconciliation") { setView("reconciliation"); setNotice({ tone: "warning", title: "Payment is not verified", message: "No access was granted. Check the server status again before trying another payment." }); }
    else { orderMutation.resetIdempotencyKey(); setView("failed"); setNotice({ tone: "error", title: "Payment not verified", message: "The server did not confirm payment. Your selected plan is preserved." }); }
  }

  async function verify(response: RazorpayPaymentCallback, serverOrder: SubscriptionOrder) {
    if (response.razorpay_order_id !== serverOrder.orderId) { setView("reconciliation"); setNotice({ tone: "warning", title: "Order mismatch", message: "The checkout response did not match the server order. No access was granted." }); return; }
    setView("verifying");
    const result = await sellerSend<PaymentStatusResult>("/api/seller/subscription/payment/verify", "POST", { paymentId: response.razorpay_payment_id, orderId: response.razorpay_order_id, signature: response.razorpay_signature });
    if (result.ok && isPaymentStatusResult(result.data) && result.data.orderId === serverOrder.orderId && result.data.status === "verified" && result.data.entitlement === "active") { setView("verified"); setNotice({ tone: "success", title: "Subscription verified", message: "The server verified the Razorpay signature and activated the fixed term." }); }
    else if (result.ok) { setView("reconciliation"); setNotice({ tone: "warning", title: "Verification needs review", message: "The response did not confirm an active entitlement. Check status before retrying." }); }
    else { setView("failed"); setNotice({ tone: "error", title: "Payment not verified", message: result.message + " Do not repeat the payment until its status is clear." }); }
  }

  async function start() {
    if (!planId) return;
    setNotice(null);
    const result = await orderMutation.mutate({ planId });
    if (!result.ok) { setView("failed"); setNotice({ tone: "error", title: "Order not created", message: result.message + " Your selected plan is preserved." }); return; }
    if (!isSubscriptionOrder(result.data)) { setView("failed"); setNotice({ tone: "error", title: "Incomplete server order", message: "Checkout was not opened because the server order was incomplete. No payment was confirmed." }); return; }
    const serverOrder = result.data;
    setOrder(serverOrder); setView("pending");
    setNotice({ tone: "info", title: "Payment pending", message: "Checkout is open or payment is pending. Access stays locked until server verification." });
    const opened = openRazorpayCheckout({ key: serverOrder.checkout.key, amount: serverOrder.checkout.amount, currency: "INR", order_id: serverOrder.checkout.orderId, name: "BEEVO seller subscription", description: serverOrder.checkout.description }, {
      onSuccess: (response) => { void verify(response, serverOrder); },
      onDismiss: () => { setView("pending"); setNotice({ tone: "warning", title: "Checkout closed", message: "No payment was confirmed. Your selected plan and order reference are preserved." }); },
      onFailure: () => { setView("failed"); setNotice({ tone: "error", title: "Payment failed", message: "The payment was not confirmed. Check the server status before retrying." }); },
    });
    if (!opened.ok) { setView("failed"); setNotice({ tone: "warning", title: "Checkout unavailable", message: opened.message }); }
  }

  if (!plan) return <><SellerBackLink href="/dashboard/subscription/plans" label="Back to plans" /><DashboardPageHeader eyebrow="Subscription payment" title="Choose a fixed term" description="Payment requires one of the three fixed BEEVO subscription plans." /><SellerEmpty title="Choose a fixed term" description="Payment requires one of the three fixed BEEVO subscription plans." action={<SellerButtonLink href="/dashboard/subscription/plans">View plans</SellerButtonLink>} /></>;
  const busy = view === "verifying" || orderMutation.status === "pending";
  const content = <>
    {!renewal ? <SellerBackLink href="/dashboard/subscription/plans" label="Back to plans" /> : null}
    <DashboardPageHeader eyebrow={renewal ? "Manual renewal" : "Subscription payment"} title={renewal ? `Renew ${plan.term}` : `Pay ${formatPrice(plan.price)} for ${plan.term}`} description="Razorpay handles this BEEVO subscription only. The server owns the amount, currency, order, and entitlement." />
    <div className="seller-payment-grid"><SellerPanel title="Fixed term" description="One-time payment; no automatic recurring billing."><h2 className="seller-plan-price">{formatPrice(plan.price)} <span>/ {plan.term}</span></h2><ul className="seller-feature-list">{planFeatures.map((feature) => <li key={feature}><Check size={15} aria-hidden="true" />{feature}</li>)}</ul><p className="seller-fine-print">The browser sends only the plan id. The server verifies the final amount and INR currency.</p></SellerPanel><SellerPanel title="Payment state" description="A browser callback is never proof of payment."><PaymentNotice tone={notice?.tone ?? "info"} title={notice?.title ?? "Ready for a server order"}>{notice?.message ?? "Creating an order does not charge a customer product order and does not activate access by itself."}</PaymentNotice><MutationNotice state={orderMutation} />{busy ? <p role="status">Waiting for the server…</p> : null}<div className="seller-form-actions">{view === "idle" || view === "failed" ? <button type="button" className="seller-button seller-button-primary" onClick={() => void start()} disabled={busy}>Create subscription order</button> : null}{order ? <button type="button" className="seller-button seller-button-secondary" onClick={() => void checkStatus(order.orderId)} disabled={busy}><RefreshCw size={16} aria-hidden="true" />Check payment status</button> : null}{view === "verified" ? <SellerButtonLink href="/dashboard/account">Continue to account</SellerButtonLink> : null}</div>{view === "reconciliation" ? <p className="seller-fine-print">Need help? <Link href="/contact">Contact BEEVO support</Link>. Do not repeat the payment until its status is clear.</p> : null}</SellerPanel></div>
  </>;
  return renewal ? content : <>{content}</>;
}

export function SubscriptionRenewWorkspace() {
  const resource = useSellerResource<SellerSubscription>("/api/seller/subscription");
  if (resource.status === "loading") return <><SellerBackLink href="/dashboard/subscription" /><DashboardPageHeader eyebrow="Manual renewal" title="Manual renewal" description="Loading the current subscription term." /><SellerLoading label="Loading renewal status" /></>;
  if (resource.status === "error") return <><SellerBackLink href="/dashboard/subscription" /><DashboardPageHeader eyebrow="Manual renewal" title="Manual renewal" description="The current subscription term could not be loaded." /><SellerError error={resource.error} onRetry={resource.retry} /><SellerButtonLink href="/dashboard/subscription/plans" variant="secondary">View fixed plans</SellerButtonLink></>;
  const planId = resource.data.planId ?? undefined;
  return <><SellerBackLink href="/dashboard/subscription" label="Back to subscription" />{planId ? <SubscriptionPaymentWorkspace planId={planId} renewal /> : <><DashboardPageHeader eyebrow="Manual renewal" title="Choose a term to renew" description="No active plan was returned. Account and security access remain available." /><SellerButtonLink href="/dashboard/subscription/plans">View fixed plans</SellerButtonLink></>}</>;
}

export function SubscriptionHistory() {
  const [page, setPage] = useState(1);
  const resource = useSellerResource<SellerList<SellerSubscriptionReceipt>>(`/api/seller/subscription/history?page=${page}&pageSize=10`);
  return <><SellerBackLink href="/dashboard/subscription" label="Back to subscription" /><DashboardPageHeader eyebrow="Settings" title="Subscription history" description="Only server-confirmed BEEVO subscription receipts appear here. Seller-reported customer payments are not included." /><ResourceBoundaryForHistory resource={resource} page={page} setPage={setPage} /></>;
}

function ResourceBoundaryForHistory({ resource, page, setPage }: { resource: ReturnType<typeof useSellerResource<SellerList<SellerSubscriptionReceipt>>>; page: number; setPage: (page: number) => void }) {
  if (resource.status === "loading") return <SellerLoading label="Loading subscription history" />;
  if (resource.status === "error") return <SellerError error={resource.error} onRetry={resource.retry} />;
  if (!resource.data.items.length) return <SellerEmpty title="No subscription receipts" description="The server returned no subscription receipt history for this seller." />;
  return <><SellerPanel title="Receipts" description={`${resource.data.pagination.total} records`}><div className="seller-table-wrap"><table className="seller-table"><caption>BEEVO subscription receipts</caption><thead><tr><th scope="col">Order</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Created</th><th scope="col">Verified</th></tr></thead><tbody>{resource.data.items.map((receipt) => <tr key={receipt.id}><td>{receipt.orderId}</td><td>{formatPrice(receipt.amount)}</td><td><SellerStatus tone={receipt.status === "verified" ? "success" : receipt.status === "failed" ? "error" : "warning"}>{receipt.status}</SellerStatus></td><td>{receipt.createdAt.slice(0, 10)}</td><td>{receipt.verifiedAt?.slice(0, 10) ?? "Not verified"}</td></tr>)}</tbody></table></div></SellerPanel><SellerPagination page={page} totalPages={resource.data.pagination.totalPages} total={resource.data.pagination.total} onPage={setPage} /></>;
}
