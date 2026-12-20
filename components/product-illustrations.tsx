import Image from "next/image";
import { Check, MessageCircle, Package, Settings, Store } from "lucide-react";
import { Badge } from "./ui";

export function StorefrontPreview() {
  return (
    <div className="product-preview storefront-preview" aria-label="Illustrative online store catalogue preview">
      <div className="preview-topbar">
        <div className="preview-store-name"><Store size={17} aria-hidden="true" /> Your store</div>
        <span className="preview-dots" aria-hidden="true">•••</span>
      </div>
      <div className="preview-store-hero">
        <div>
          <span className="preview-kicker">PHYSICAL GOODS</span>
          <h3>Made to be shared.</h3>
          <p>A simple catalogue, ready for your customers.</p>
        </div>
        <span className="preview-round-icon"><Package size={20} aria-hidden="true" /></span>
      </div>
      <div className="preview-product-grid">
        <div className="preview-product-card">
          <Image src="/images/clothes.avif" alt="Folded physical clothing illustration" width={1817} height={2272} />
          <div><strong>Cotton kurta</strong><span>Size & colour options</span></div>
        </div>
        <div className="preview-product-card">
          <Image src="/images/jewellery.avif" alt="Physical jewellery illustration" width={1817} height={2272} />
          <div><strong>Jhumka set</strong><span>Variant details included</span></div>
        </div>
      </div>
      <div className="preview-caption"><Badge>Illustrative preview</Badge><span>Not a live seller store</span></div>
    </div>
  );
}

export function OrderRequestPreview() {
  return (
    <div className="product-preview order-preview" aria-label="Illustrative WhatsApp order request handoff">
      <div className="order-preview-heading">
        <span className="message-icon"><MessageCircle size={21} aria-hidden="true" /></span>
        <div><strong>Order request</strong><span>Sample conversation</span></div>
        <Badge tone="lime">Handoff</Badge>
      </div>
      <div className="order-request-bubble">
        <span className="bubble-label">CUSTOMER REQUEST</span>
        <p>I’d like the cotton kurta in medium and sage.</p>
        <div className="order-request-items"><Package size={16} aria-hidden="true" /> 1 item · variant selected</div>
        <div className="order-request-product">
          <Image src="/images/clothes.avif" alt="" width={1817} height={2272} />
          <div><strong>Cotton kurta</strong><span>Size M · Sage</span></div>
          <b>₹899</b>
        </div>
      </div>
      <div className="order-request-reply">
        <Check size={16} aria-hidden="true" /> The seller confirms details and payment directly with the customer.
      </div>
      <div className="order-request-handoff">
        <MessageCircle size={18} aria-hidden="true" />
        <div><strong>Ready for WhatsApp</strong><span>Illustrative order request summary</span></div>
        <Check size={17} aria-hidden="true" />
      </div>
      <div className="preview-caption"><Badge>Illustrative preview</Badge><span>No payment is collected by BEEVO</span></div>
    </div>
  );
}

export function SellerWorkspacePreview() {
  return (
    <div className="product-preview workspace-preview" aria-label="Illustrative seller workspace preview">
      <div className="workspace-sidebar">
        <div className="workspace-brand"><Store size={18} aria-hidden="true" /> BEEVO</div>
        <span className="workspace-item active"><Package size={16} aria-hidden="true" /> Catalogue</span>
        <span className="workspace-item"><MessageCircle size={16} aria-hidden="true" /> Order requests</span>
        <span className="workspace-item"><Settings size={16} aria-hidden="true" /> Store details</span>
      </div>
      <div className="workspace-content">
        <div className="workspace-title"><div><span className="preview-kicker">SELLER WORKSPACE</span><h3>Your catalogue</h3></div><Badge>Sample data</Badge></div>
        <div className="workspace-row"><span className="workspace-thumb"><Image src="/images/clothes.avif" alt="" width={1817} height={2272} /></span><div><strong>Cotton kurta</strong><span>2 variants · stock details</span></div><span className="workspace-status">Ready</span></div>
        <div className="workspace-row"><span className="workspace-thumb"><Image src="/images/jewellery.avif" alt="" width={1817} height={2272} /></span><div><strong>Jhumka set</strong><span>Colour variant</span></div><span className="workspace-status">Ready</span></div>
        <div className="workspace-note">Illustrative interface only. Your actual catalogue and orders are managed by you.</div>
      </div>
    </div>
  );
}
