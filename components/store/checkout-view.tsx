"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, LockKeyhole, MessageCircle, ShieldCheck } from "lucide-react";
import type { CheckoutCustomer, CheckoutIntentResponse } from "@/lib/store/contracts";
import type { CheckoutField } from "@/lib/store/validation";
import { createCheckoutIntent } from "@/lib/store/client";
import { formatInr } from "@/lib/store/format";
import { EMPTY_CHECKOUT, firstCheckoutError, normaliseCheckout, validateCheckout } from "@/lib/store/validation";
import type { CheckoutErrors } from "@/lib/store/validation";
import { useStoreCart } from "./cart-provider";
import { OrderStatusTimeline, OrderSummary, statusLabel } from "./order-status";

const FIELDS: Array<{
  name: CheckoutField;
  label: string;
  required?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: "text" | "tel" | "email" | "numeric";
  placeholder?: string;
}> = [
  { name: "fullName", label: "Full name", required: true, autoComplete: "name", placeholder: "Your full name" },
  { name: "phone", label: "Mobile number", required: true, type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "10-digit mobile number" },
  { name: "email", label: "Email (optional)", type: "email", autoComplete: "email", inputMode: "email", placeholder: "you@example.com" },
  { name: "addressLine1", label: "Address line 1", required: true, autoComplete: "address-line1", placeholder: "House number and street" },
  { name: "addressLine2", label: "Address line 2 (optional)", autoComplete: "address-line2", placeholder: "Area, landmark, or apartment" },
  { name: "locality", label: "Locality / area", required: true, autoComplete: "address-level3", placeholder: "Your locality" },
  { name: "city", label: "City", required: true, autoComplete: "address-level2", placeholder: "Your city" },
  { name: "state", label: "State", required: true, autoComplete: "address-level1", placeholder: "Your state" },
  { name: "pincode", label: "PIN code", required: true, inputMode: "numeric", autoComplete: "postal-code", placeholder: "6-digit PIN code" },
];

function newIdempotencyKey() {
  if (typeof crypto === "undefined") return null;
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function CheckoutView({ storeSlug, serverBacked }: { storeSlug: string; serverBacked: boolean }) {
  const { items, subtotalMinor, restored, clearCart } = useStoreCart();
  const [values, setValues] = useState<CheckoutCustomer>(EMPTY_CHECKOUT);
  const [discountCode, setDiscountCode] = useState("");
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<CheckoutIntentResponse | null>(null);
  const [whatsappOpened, setWhatsappOpened] = useState(false);
  const idempotencyKey = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const completedRef = useRef(false);
  const serverErrorRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const base = `/store/${storeSlug}`;

  useEffect(() => {
    idempotencyKey.current = null;
  }, [items]);

  useEffect(() => {
    if (serverError) serverErrorRef.current?.focus();
  }, [serverError]);

  useEffect(() => {
    if (success) successRef.current?.focus();
  }, [success]);

  function updateField(field: CheckoutField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setServerError(null);
    // A changed request is a new intent; an unchanged retry reuses the key.
    idempotencyKey.current = null;
  }

  function validateField(field: CheckoutField) {
    const error = validateCheckout(normaliseCheckout(values))[field];
    setErrors((current) => {
      const next = { ...current };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || completedRef.current || success) return;
    const normalised = normaliseCheckout(values);
    setValues(normalised);
    const nextErrors = validateCheckout(normalised);
    setErrors(nextErrors);
    const firstError = firstCheckoutError(nextErrors);
    if (firstError) {
      document.getElementById(`checkout-${firstError}`)?.focus();
      return;
    }
    if (items.length === 0) {
      setServerError("Your cart is empty. Add an item before requesting an order.");
      return;
    }
    const key = idempotencyKey.current ?? newIdempotencyKey();
    if (!key) {
      setServerError("A secure request key is unavailable in this browser. Your entries are preserved.");
      return;
    }
    idempotencyKey.current = key;
    submittingRef.current = true;
    setSubmitting(true);
    setServerError(null);
    try {
      const result = await createCheckoutIntent(storeSlug, {
        items: items.map((item) => ({ productId: item.productId, variantId: item.variantId, quantity: item.quantity })),
        customer: normalised,
        ...(discountCode.trim() ? { discountCode: discountCode.trim().toUpperCase() } : {}),
      }, key);
      if (result.ok) {
        completedRef.current = true;
        setSuccess(result.data);
        setWhatsappOpened(false);
        clearCart();
      } else {
        // Deliberately do not clear values, items, or the idempotency key on failure.
        setServerError(result.message);
      }
    } catch {
      setServerError("The secure request could not be completed. No order was saved; your entries are preserved.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!restored) return <div className="store-cart-loading" aria-busy="true" aria-label="Loading checkout"><span /><span /><span /></div>;

  if (success) {
    return (
      <div className="store-checkout-success">
        <div className="store-success-heading">
          <ShieldCheck size={32} aria-hidden="true" />
          <p className="store-product-kicker">Secure server response</p>
          <h1 ref={successRef} tabIndex={-1}>{statusLabel(success.order.status)}</h1>
          <p>Reference <strong>{success.order.reference}</strong>. This response confirms only the state reported by the secure order service.</p>
        </div>
        <OrderStatusTimeline order={success.order} />
        <OrderSummary order={success.order} />
        <div className="store-success-actions">
          <Link href={`${base}/order?reference=${encodeURIComponent(success.order.reference)}`} className="store-button store-button-primary">View secure confirmation <ArrowRight size={17} aria-hidden="true" /></Link>
          {success.handoffUrl ? (
            <a href={success.handoffUrl} target="_blank" rel="noreferrer" className="store-button store-button-secondary" onClick={() => setWhatsappOpened(true)}><MessageCircle size={17} aria-hidden="true" />Open WhatsApp</a>
          ) : null}
        </div>
        {success.handoffUrl ? (
          <p className="store-form-note" role="status">{whatsappOpened ? "WhatsApp was opened. This does not confirm that a message was sent, delivered, or read." : "WhatsApp has not been opened. Opening it will not send or deliver a message by itself."}</p>
        ) : <p className="store-form-note">No server-issued WhatsApp link was provided. The saved request remains separate from WhatsApp; no message has been sent.</p>}
        <p className="store-privacy-note"><LockKeyhole size={16} aria-hidden="true" />No customer payment was collected by BEEVO. Your confirmation is protected by a secure, short-lived browser session; keep this device and browser for tracking.</p>
      </div>
    );
  }

  if (items.length === 0) {
    return <div className="store-empty-state"><h1>Your cart is empty</h1><p>Add a product before continuing to guest checkout.</p><Link href={base} className="store-button store-button-primary">Browse products</Link></div>;
  }

  return (
    <div className="store-checkout-layout">
      <form className="store-checkout-form" onSubmit={submit} noValidate aria-busy={submitting}>
        <div className="store-form-heading">
          <p className="store-product-kicker">Guest checkout · no account required</p>
          <h1>Where should the seller reach you?</h1>
          <p>Required fields are marked. Your entries stay in this form after validation or server errors; this preview does not save them to browser storage.</p>
        </div>
        {!serverBacked ? <div className="store-alert store-alert-info" role="note"><strong>Showcase checkout.</strong> This catalogue is illustrative. A real request requires a server-backed catalogue and Prompt 6’s secure order service.</div> : null}
        {serverError ? <div ref={serverErrorRef} tabIndex={-1} className="store-alert store-alert-error" role="alert">{serverError}</div> : null}
        <div className="store-form-grid">
          {FIELDS.map((field) => {
            const error = errors[field.name];
            const errorId = `checkout-${field.name}-error`;
            return (
              <label key={field.name} className={`store-field ${field.name === "addressLine1" || field.name === "addressLine2" ? "store-field-wide" : ""}`} htmlFor={`checkout-${field.name}`}>
                <span>{field.label}{field.required ? <span aria-hidden="true"> *</span> : null}</span>
                <input
                  id={`checkout-${field.name}`}
                  name={field.name}
                  type={field.type ?? "text"}
                  value={values[field.name]}
                  onChange={(event) => updateField(field.name, event.target.value)}
                  onBlur={() => validateField(field.name)}
                  autoComplete={field.autoComplete}
                  inputMode={field.inputMode}
                  placeholder={field.placeholder}
                  required={field.required}
                  disabled={submitting}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? errorId : undefined}
                />
                {error ? <span id={errorId} className="store-field-error">{error}</span> : null}
              </label>
            );
          })}
          <label className="store-field store-field-wide" htmlFor="checkout-discount">
            <span>Discount code (optional)</span>
            <input
              id="checkout-discount"
              name="discountCode"
              type="text"
              value={discountCode}
              onChange={(event) => { setDiscountCode(event.target.value.toUpperCase()); setServerError(null); idempotencyKey.current = null; }}
              maxLength={40}
              autoCapitalize="characters"
              autoComplete="off"
              disabled={submitting}
              placeholder="Server-validated code"
            />
            <span className="store-field-hint">The server checks eligibility, schedule, and usage. No discount is promised in this browser.</span>
          </label>
          <label className="store-field store-field-wide" htmlFor="checkout-note">
            <span>Order note (optional)</span>
            <textarea id="checkout-note" name="note" value={values.note} onChange={(event) => updateField("note", event.target.value)} onBlur={() => validateField("note")} rows={4} maxLength={500} placeholder="Anything the seller should know" disabled={submitting} aria-invalid={Boolean(errors.note)} aria-describedby={errors.note ? "checkout-note-error" : undefined} />
            {errors.note ? <span id="checkout-note-error" className="store-field-error">{errors.note}</span> : null}
          </label>
        </div>
        <button type="submit" className="store-button store-button-primary store-full-width" disabled={submitting}>
          {submitting ? "Checking secure request…" : "Save order request"}<ArrowRight size={17} aria-hidden="true" />
        </button>
        <p className="store-form-note"><LockKeyhole size={15} aria-hidden="true" />No payment details are requested. An unconfirmed request may expire and its reserved stock be released after 24 hours. The seller confirms availability, final amount, and shipping before any payment arrangement.</p>
      </form>
      <aside className="store-checkout-summary" aria-label="Order request summary">
        <p className="store-product-kicker">{serverBacked ? "Browser snapshot" : "Preview summary"}</p>
        <h2>Your request</h2>
        <ul>{items.map((item) => <li key={`${item.productId}:${item.variantId}`}><span>{item.productName}<small>{item.variantLabel} · Qty {item.quantity}</small></span><strong>{formatInr(item.priceMinor * item.quantity)}</strong></li>)}</ul>
        <dl><div><dt>{serverBacked ? "Listed subtotal" : "Preview subtotal"}</dt><dd>{formatInr(subtotalMinor)}</dd></div><div><dt>Shipping</dt><dd>Seller will confirm</dd></div></dl>
        <p className="store-form-note">No final total, discount, delivery date, or payment is promised by this browser.</p>
        {submitting ? <span className="store-form-note">Editing is locked while the secure request is being checked.</span> : <Link href={`${base}/cart`} className="store-text-link">Edit cart</Link>}
      </aside>
    </div>
  );
}
