import Image from "next/image";
import { Check, Clock3, MessageCircle, ShieldCheck } from "lucide-react";
import type { OrderEventType, PublicOrder } from "@/lib/store/contracts";
import { formatInr, formatOrderDate } from "@/lib/store/format";

const STEPS: Array<{ type: OrderEventType; label: string; description: string }> = [
  { type: "request_saved", label: "Order request saved", description: "A durable request exists. This is not seller confirmation or a payment receipt." },
  { type: "whatsapp_opened", label: "WhatsApp opened", description: "Opening WhatsApp does not prove a message was sent, delivered, or read." },
  { type: "message_sent", label: "Message sent", description: "The server reports sending only; delivery and reading are not confirmed." },
  { type: "seller_confirmed", label: "Seller confirmed", description: "The seller explicitly confirmed the order request." },
];

export function statusLabel(status: PublicOrder["status"]) {
  if (status === "cancelled") return "Request cancelled";
  return STEPS.find((step) => step.type === status)?.label ?? "Order request saved";
}

export function OrderStatusTimeline({ order }: { order: PublicOrder }) {
  const events = new Map(order.events.map((event) => [event.type, event]));
  return (
    <section className="store-order-status" aria-labelledby="order-status-title">
      <div className="store-order-status-heading">
        <span className="store-status-icon">{order.status === "seller_confirmed" ? <ShieldCheck size={24} aria-hidden="true" /> : order.status === "message_sent" ? <MessageCircle size={24} aria-hidden="true" /> : <Clock3 size={24} aria-hidden="true" />}</span>
        <div>
          <p className="store-product-kicker">Reference {order.reference}</p>
          <h2 id="order-status-title">{statusLabel(order.status)}</h2>
          <p>{order.status === "cancelled" ? "The seller cancelled this request. No payment or delivery is implied." : STEPS.find((step) => step.type === order.status)?.description ?? "The seller will review the request."}</p>
        </div>
      </div>
      <ol className="store-status-steps">
        {STEPS.map((step) => {
          const event = events.get(step.type);
          const current = order.status === step.type;
          return (
            <li key={step.type} className={event ? "is-complete" : ""} aria-current={current ? "step" : undefined}>
              <span className="store-status-step-icon">{event ? <Check size={16} aria-hidden="true" /> : <Clock3 size={16} aria-hidden="true" />}</span>
              <div><strong>{step.label}</strong>{event ? <time dateTime={event.at}>{formatOrderDate(event.at)}</time> : <span>Not reported yet</span>}</div>
            </li>
          );
        })}
      </ol>
      {order.status === "cancelled" ? <p className="store-form-note">This cancellation is shown only because it was returned by the secure order service.</p> : null}
    </section>
  );
}

export function OrderSummary({ order }: { order: PublicOrder }) {
  return (
    <section className="store-order-summary" aria-labelledby="order-summary-title">
      <p className="store-product-kicker">Request summary</p>
      <h2 id="order-summary-title">Items in this request</h2>
      <ul>
        {order.items.map((item) => (
          <li key={`${item.productId}:${item.variantId ?? "base"}`}>
            <div className="store-order-item-image">{item.image ? <Image src={item.image.src} alt={item.image.alt} width={item.image.width} height={item.image.height} sizes="72px" /> : null}</div>
            <div><strong>{item.productName}</strong><span>{item.variantLabel ?? "Standard"} · Qty {item.quantity}</span></div>
            <span>{formatInr(item.lineTotalMinor)}</span>
          </li>
        ))}
      </ul>
      <dl>
        <div><dt>Requested subtotal</dt><dd>{formatInr(order.subtotalMinor)}</dd></div>
        {order.discountMinor ? <div><dt>Server-validated discount</dt><dd>−{formatInr(order.discountMinor)}</dd></div> : null}
        {order.totalMinor !== undefined ? <div><dt>Request total before shipping</dt><dd>{formatInr(order.totalMinor)}</dd></div> : null}
        <div><dt>Shipping</dt><dd>Seller will confirm</dd></div>
      </dl>
      <p className="store-form-note">The subtotal and any discount are server-returned request information, not a payment receipt. Shipping and final amount remain subject to seller confirmation.</p>
    </section>
  );
}
