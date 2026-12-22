"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Eye, EyeOff, LockKeyhole, Search } from "lucide-react";
import type { PublicOrder } from "@/lib/store/contracts";
import { trackOrder } from "@/lib/store/client";
import { OrderStatusTimeline, OrderSummary } from "./order-status";

export function TrackingView({ storeSlug }: { storeSlug: string }) {
  const [reference, setReference] = useState("");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const base = `/store/${storeSlug}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!reference.trim()) {
      setError("Enter your order reference. An older private link token is optional.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await trackOrder(storeSlug, reference.trim(), token.trim() || undefined);
    if (result.ok) setOrder(result.data.order);
    else setError(result.message);
    setSubmitting(false);
  }

  if (order) {
    return (
      <div className="store-tracking-result">
        <div className="store-success-heading">
          <LockKeyhole size={30} aria-hidden="true" />
          <p className="store-product-kicker">Verified with a secure order session</p>
          <h1>Order tracking</h1>
          <p>Only non-personal order events and items are shown. No customer contact or address details are revealed.</p>
        </div>
        <OrderStatusTimeline order={order} />
        <OrderSummary order={order} />
        <button type="button" className="store-text-button" onClick={() => { setOrder(null); setToken(""); setReference(""); }}>Check another request</button>
      </div>
    );
  }

  return (
    <div className="store-tracking-layout">
      <form className="store-tracking-form" onSubmit={submit} noValidate>
        <p className="store-product-kicker">Private order lookup</p>
        <h1>Track an order request</h1>
        <p>Enter the reference from your saved request. Your secure browser session is used when available.</p>
        <div className="store-privacy-callout"><LockKeyhole size={20} aria-hidden="true" /><p><strong>A reference alone does not reveal an order.</strong> Invalid, expired, and not-found lookups intentionally return the same non-enumerating response.</p></div>
        {error ? <div className="store-alert store-alert-error" role="alert" tabIndex={-1}>{error}</div> : null}
        <label className="store-field" htmlFor="tracking-reference">
          <span>Order reference</span>
          <input id="tracking-reference" name="reference" value={reference} onChange={(event) => { setReference(event.target.value); setError(null); }} autoComplete="off" required aria-invalid={Boolean(error && !reference.trim())} />
        </label>
        <label className="store-field" htmlFor="tracking-token">
          <span>Legacy private access token (optional)</span>
          <span className="store-password-field">
            <input id="tracking-token" name="accessToken" type={showToken ? "text" : "password"} value={token} onChange={(event) => { setToken(event.target.value); setError(null); }} autoComplete="off" aria-invalid={Boolean(error && token.trim() && !/^[A-Za-z0-9_-]{32,128}$/.test(token.trim()))} />
            <button type="button" className="store-icon-button" onClick={() => setShowToken((visible) => !visible)} aria-label={showToken ? "Hide access token" : "Show access token"} aria-pressed={showToken}>{showToken ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
          </span>
        </label>
        <button type="submit" className="store-button store-button-primary store-full-width" disabled={submitting}><Search size={17} aria-hidden="true" />{submitting ? "Checking securely…" : "Track request"}</button>
        <p className="store-form-note">New confirmations use an HttpOnly cookie. An older token is sent only to the one-time exchange endpoint, never to the normal tracking lookup.</p>
      </form>
      <aside className="store-tracking-aside">
        <h2>What tracking can tell you</h2>
        <ul><li>Whether a durable request was saved</li><li>Whether WhatsApp was opened</li><li>Whether a message was reported sent</li><li>Whether the seller explicitly confirmed</li></ul>
        <p>Opening WhatsApp does not prove sending, delivery, or reading. No payment receipt is shown here.</p>
        <Link href={base} className="store-text-link">Return to store</Link>
      </aside>
    </div>
  );
}
