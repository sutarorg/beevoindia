"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import type { PublicOrder } from "@/lib/store/contracts";
import { getOrderConfirmation } from "@/lib/store/client";
import { OrderStatusTimeline, OrderSummary, statusLabel } from "./order-status";

type ConfirmationState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; order: PublicOrder };

export function OrderConfirmation({ storeSlug, reference }: { storeSlug: string; reference: string }) {
  const params = useParams<{ token: string }>();
  const token = typeof params.token === "string" && params.token ? params.token : undefined;
  // Remount for new credentials so a previous order can never remain visible.
  return <OrderConfirmationForToken key={`${reference}:${token ?? ""}`} storeSlug={storeSlug} reference={reference} token={token} />;
}

function OrderConfirmationForToken({ storeSlug, reference, token }: { storeSlug: string; reference: string; token?: string }) {
  const [state, setState] = useState<ConfirmationState>({ status: "loading" });
  const base = `/store/${storeSlug}`;

  useEffect(() => {
    let active = true;
    getOrderConfirmation(storeSlug, reference, token).then((result) => {
      if (!active) return;
      if (result.ok && token) {
        // A legacy token is exchanged once; remove it from the address bar and
        // browser history entry before showing the cookie-backed confirmation.
        window.history.replaceState(null, "", `${base}/order?reference=${encodeURIComponent(reference)}`);
      }
      setState(result.ok ? { status: "success", order: result.data.order } : { status: "error", message: result.message });
    });
    return () => { active = false; };
  }, [storeSlug, reference, token, base]);

  if (state.status === "loading") {
    return <div className="store-confirmation-loading" aria-busy="true" aria-label="Verifying secure order confirmation"><span /><span /><span /></div>;
  }

  if (state.status === "error") {
    return (
      <div className="store-empty-state store-confirmation-error">
        <LockKeyhole size={32} aria-hidden="true" />
        <h1>We couldn’t open this confirmation</h1>
        <p role="alert">{state.message}</p>
        <p>No customer details were revealed. Use a valid secure confirmation session or an older private link.</p>
        <Link href={`${base}/track`} className="store-button store-button-primary">Go to order tracking</Link>
        <Link href={base} className="store-text-link">Return to store</Link>
      </div>
    );
  }

  return (
    <div className="store-confirmation">
      <div className="store-success-heading">
        <ShieldCheck size={32} aria-hidden="true" />
        <p className="store-product-kicker">Secure confirmation · no customer details exposed</p>
        <h1>{statusLabel(state.order.status)}</h1>
        <p>Reference <strong>{state.order.reference}</strong>. This page was verified with your reference and secure browser session; an older private link is exchanged only once.</p>
      </div>
      <p>Unconfirmed requests may expire and reserved stock may be released after 24 hours. Please contact the seller if you need to place a new request.</p>
      <OrderStatusTimeline order={state.order} />
      <OrderSummary order={state.order} />
      <div className="store-success-actions">
        <Link href={`${base}/track`} className="store-button store-button-secondary">Track this request</Link>
        <Link href={base} className="store-text-link">Return to store</Link>
      </div>
      <p className="store-privacy-note"><LockKeyhole size={16} aria-hidden="true" />BEEVO does not collect customer-order payments. Seller confirmation and any later payment arrangement are separate from this saved request.</p>
    </div>
  );
}
