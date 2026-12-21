"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, LoaderCircle, LockKeyhole, RefreshCw } from "lucide-react";
import { FormAlert } from "@/components/auth/form-controls";
import { isOnboardingDraft, readOnboardingDraft, persistOnboardingDraft } from "@/lib/auth/draft";
import type { OnboardingDraft, PaymentStatusResult, RazorpayPaymentCallback, SubscriptionOrder } from "@/lib/auth/contracts";
import { integrationErrorMessage } from "@/lib/auth/ui";
import {
  createSubscriptionOrder,
  getSubscriptionPaymentStatus,
  loadOnboardingDraft,
  verifySubscriptionPayment,
} from "@/lib/integrations/onboarding";
import { openRazorpayCheckout } from "@/lib/integrations/razorpay";
import { formatPrice, planFeatures, plans } from "@/lib/site";

type PaymentView = "idle" | "creating" | "pending" | "verifying" | "checking" | "dismissed" | "failed" | "reconciliation" | "verified" | "unavailable";
type Notice = { tone: "info" | "success" | "error" | "warning"; title?: string; message: string };

function isSubscriptionOrder(value: SubscriptionOrder | undefined): value is SubscriptionOrder {
  return Boolean(
    value &&
    typeof value.orderId === "string" && value.orderId &&
    value.checkout &&
    value.checkout.orderId === value.orderId &&
    typeof value.checkout.key === "string" && value.checkout.key &&
    Number.isInteger(value.checkout.amount) && value.checkout.amount > 0 &&
    value.checkout.currency === "INR" &&
    typeof value.checkout.description === "string",
  );
}

export function SubscriptionPayment() {
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<PaymentView>("idle");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [order, setOrder] = useState<SubscriptionOrder | null>(null);
  const busyRef = useRef(false);
  const verifyRef = useRef(false);
  const statusRef = useRef(false);
  const orderKeyRef = useRef<{ plan: string; key: string } | null>(null);

  function orderKey(plan: string) {
    if (orderKeyRef.current?.plan === plan) return orderKeyRef.current.key;
    const key = window.crypto.randomUUID();
    orderKeyRef.current = { plan, key };
    return key;
  }

  const applyPaymentResult = useCallback((result: PaymentStatusResult | undefined, expectedOrderId: string) => {
    if (!result || result.orderId !== expectedOrderId) {
      setView("reconciliation");
      setNotice({ tone: "warning", title: "Order status needs review", message: "The server response did not match this order. No access was granted; check the status before retrying." });
      return;
    }
    if (result.status === "verified" && result.entitlement === "active") {
      orderKeyRef.current = null;
      setView("verified");
      setNotice({ tone: "success", title: "Payment verified", message: "Your BEEVO subscription is active. Continue to the seller dashboard." });
    } else if (result.status === "pending") {
      setView("pending");
      setNotice({ tone: "info", title: "Payment pending", message: "The payment is not verified yet. Seller access remains locked; check status again later." });
    } else if (result.status === "reconciliation") {
      setView("reconciliation");
      setNotice({ tone: "warning", title: "Reconciliation needed", message: "The payment needs server reconciliation. Do not pay again until its status is checked." });
    } else {
      // A server-confirmed failed payment may be followed by a new order.
      // Pending/reconciliation states deliberately retain the original key.
      orderKeyRef.current = null;
      setView("failed");
      setNotice({ tone: "error", title: "Payment not verified", message: "The payment failed or could not be verified. Your draft and selected plan are preserved." });
    }
  }, []);

  const checkStatus = useCallback(async (orderId: string) => {
    if (statusRef.current) return;
    statusRef.current = true;
    setView("checking");
    setNotice(null);
    try {
      const result = await getSubscriptionPaymentStatus(orderId);
      if (result.ok) applyPaymentResult(result.data, orderId);
      else {
        setView("reconciliation");
        setNotice({ tone: "warning", title: "Status could not be checked", message: "We couldn't confirm this payment. Do not create a duplicate order; retry the status check or contact support." });
      }
    } finally {
      statusRef.current = false;
    }
  }, [applyPaymentResult]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      const local = readOnboardingDraft();
      if (local) {
        setDraft(local);
        setLoading(false);
        if (local.paymentOrderId) void checkStatus(local.paymentOrderId);
        return;
      }
      void loadOnboardingDraft().then((result) => {
        if (!active) return;
        if (result.ok && isOnboardingDraft(result.data?.draft)) {
          setDraft(result.data.draft);
          if (result.data.draft.paymentOrderId) void checkStatus(result.data.draft.paymentOrderId);
        } else if (result.ok) {
          setNotice({ tone: "warning", message: "The saved setup response was incomplete. Return to onboarding to recover the draft; no payment was started." });
        } else {
          setNotice({ tone: "warning", message: "Your setup draft could not be loaded. Return to onboarding to recover it; no payment was started." });
        }
      }).catch(() => {
        if (active) setNotice({ tone: "warning", message: "Your setup draft could not be loaded. Return to onboarding to recover it; no payment was started." });
      }).finally(() => {
        if (active) setLoading(false);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [checkStatus]);

  async function verifyPayment(serverOrder: SubscriptionOrder, response: RazorpayPaymentCallback) {
    if (verifyRef.current) return;
    if (response.razorpay_order_id !== serverOrder.orderId) {
      setView("reconciliation");
      setNotice({ tone: "warning", title: "Order mismatch", message: "The checkout response did not match the server order. No access was granted; contact support before retrying." });
      return;
    }
    verifyRef.current = true;
    setView("verifying");
    setNotice(null);
    try {
      const result = await verifySubscriptionPayment({
        paymentId: response.razorpay_payment_id,
        orderId: response.razorpay_order_id,
        signature: response.razorpay_signature,
      });
      if (result.ok) applyPaymentResult(result.data, serverOrder.orderId);
      else if (result.code === "payment_pending" || result.code === "reconciliation_required") {
        setView("reconciliation");
        setNotice({ tone: "warning", title: "Verification pending", message: "The browser callback is not proof of payment. Check the server payment status before trying again." });
      } else {
        setView("failed");
        setNotice({ tone: "error", message: integrationErrorMessage(result, "Payment verification failed. Your draft and plan are preserved; check status before retrying.") });
      }
    } finally {
      verifyRef.current = false;
    }
  }

  async function startPayment() {
    if (!draft?.plan || busyRef.current) return;
    busyRef.current = true;
    setView("creating");
    setNotice(null);
    try {
      // The browser sends only planId. The server owns amount, currency, and order creation.
      const result = await createSubscriptionOrder(draft.plan, orderKey(draft.plan));
      if (!result.ok) {
        setView("failed");
        setNotice({ tone: "error", title: "Order not created", message: integrationErrorMessage(result, "We couldn't create the subscription order. Your draft and plan are preserved; try again.") });
        return;
      }
      const serverOrder = result.data;
      if (!isSubscriptionOrder(serverOrder)) {
        setView("failed");
        setNotice({ tone: "error", title: "Order not created", message: "The server order response was incomplete. Checkout was not opened; your draft and plan are preserved." });
        return;
      }
      const nextDraft = { ...draft, paymentOrderId: serverOrder.orderId };
      if (!persistOnboardingDraft(nextDraft)) {
        setView("failed");
        setNotice({ tone: "error", title: "Draft could not be preserved", message: "This browser could not save the order reference. Checkout was not opened; no payment was confirmed." });
        return;
      }
      setOrder(serverOrder);
      setDraft(nextDraft);
      setView("pending");
      setNotice({ tone: "info", title: "Payment pending", message: "Checkout is open or payment is pending. Access stays locked until server verification." });
      const opened = openRazorpayCheckout({
        key: serverOrder.checkout.key,
        amount: serverOrder.checkout.amount,
        currency: serverOrder.checkout.currency,
        order_id: serverOrder.checkout.orderId,
        name: "BEEVO seller subscription",
        description: serverOrder.checkout.description,
      }, {
        onSuccess: (response) => { void verifyPayment(serverOrder, response); },
        onDismiss: () => {
          setView("dismissed");
          setNotice({ tone: "warning", title: "Checkout closed", message: "No payment was confirmed. Your store draft and selected plan are preserved; you can retry or check the existing order." });
        },
        onFailure: () => {
          setView("failed");
          setNotice({ tone: "error", title: "Payment failed", message: "The payment was not confirmed. Your draft and plan are preserved; check status before retrying." });
        },
      });
      if (!opened.ok) {
        setView("unavailable");
        setNotice({ tone: "warning", title: "Checkout unavailable", message: opened.message });
      }
    } finally {
      busyRef.current = false;
    }
  }

  if (loading) return <FormAlert tone="info">Loading your saved setup draft. No payment has been started.</FormAlert>;

  if (!draft) {
    return (
      <div className="payment-empty">
        <FormAlert tone="warning">{notice?.message ?? "We could not find a setup draft. Return to onboarding to recover your entries; no payment was started."}</FormAlert>
        <Link href="/onboarding" className="button button-primary auth-submit">Return to onboarding</Link>
      </div>
    );
  }

  const selectedPlan = plans.find((plan) => plan.id === draft.plan);
  if (!selectedPlan) {
    return (
      <div className="payment-empty">
        <FormAlert tone="info">Choose a fixed subscription term before continuing to payment.</FormAlert>
        <Link href="/onboarding" className="button button-primary auth-submit">Choose a plan</Link>
      </div>
    );
  }

  const orderId = order?.orderId ?? draft.paymentOrderId;
  const busy = view === "creating" || view === "verifying" || view === "checking";
  const canStart = view === "idle" || view === "failed" || view === "dismissed" || view === "unavailable";

  return (
    <div className="subscription-payment">
      <div className="payment-preview-note"><LockKeyhole size={16} aria-hidden="true" /><span>Secure payment preview: no seller access is granted until the server verifies the payment.</span></div>
      <div className="payment-grid">
        <section className="payment-plan-card" aria-labelledby="payment-plan-title">
          <p className="auth-form-eyebrow">BEEVO subscription</p>
          <h2 id="payment-plan-title">{formatPrice(selectedPlan.price)} <span>/ {selectedPlan.term}</span></h2>
          <p>One-time payment for a fixed subscription term. Every plan includes the same features.</p>
          <ul>{planFeatures.map((feature) => <li key={feature}><Check size={15} aria-hidden="true" />{feature}</li>)}</ul>
          <div className="payment-policy"><strong>No free plan or trial.</strong><span>Renewal is manual. There is no automatic recurring billing claim.</span></div>
        </section>
        <section className="payment-state-card" aria-labelledby="payment-state-title">
          <p className="auth-form-eyebrow">Subscription payment</p>
          <h2 id="payment-state-title">Pay for your fixed term</h2>
          <p className="payment-state-description">The server creates the Razorpay order and controls the amount and INR currency. Plan selection alone does not activate access.</p>
          {notice ? <FormAlert tone={notice.tone} title={notice.title}>{notice.message}</FormAlert> : null}
          {view === "idle" ? <FormAlert tone="info">Ready when you are. The next action creates a secure BEEVO subscription order; it does not charge a customer product order.</FormAlert> : null}
          {busy ? <div className="payment-working" role="status"><LoaderCircle className="auth-spinner" size={20} aria-hidden="true" /><span>{view === "creating" ? "Creating a server-owned order…" : view === "verifying" ? "Verifying the payment with the server…" : "Checking the server payment status…"}</span></div> : null}
          <div className="payment-actions">
            {canStart ? <button type="button" className="button button-primary auth-submit" onClick={() => void startPayment()} disabled={busy}>Pay {formatPrice(selectedPlan.price)} for {selectedPlan.term} <ArrowRight size={17} aria-hidden="true" /></button> : null}
            {orderId && !busy && view !== "verified" ? <button type="button" className="button button-secondary" onClick={() => void checkStatus(orderId)}><RefreshCw size={16} aria-hidden="true" />Check payment status</button> : null}
            {view === "verified" ? <Link href="/dashboard" className="button button-primary auth-submit">Continue to seller dashboard <ArrowRight size={17} aria-hidden="true" /></Link> : null}
            <Link href="/onboarding" className="auth-text-button payment-back"><ArrowLeft size={15} aria-hidden="true" />Back to setup</Link>
          </div>
          {view === "reconciliation" ? <p className="auth-fine-print">Need help reconciling a payment? <Link href="/contact">Contact BEEVO support</Link>. Do not repeat the payment until the status is clear.</p> : null}
        </section>
      </div>
    </div>
  );
}
