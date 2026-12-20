import Link from "next/link";

export default function StoreNotFound() {
  return (
    <div className="container store-empty-state store-route-error">
      <p className="store-product-kicker">Store or product not found</p>
      <h1>We couldn’t find that storefront page</h1>
      <p>The link may be incomplete or the preview may not exist. No order or customer information was accessed.</p>
      <Link href="/" className="store-button store-button-primary">Return to BEEVO</Link>
    </div>
  );
}
