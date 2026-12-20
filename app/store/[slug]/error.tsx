"use client";

import Link from "next/link";

export default function StoreError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container store-empty-state store-route-error">
      <h1>This storefront could not be loaded</h1>
      <p>No order or customer information was changed. Try loading the page again.</p>
      <button type="button" className="store-button store-button-primary" onClick={reset}>Try again</button>
      <Link href="/" className="store-text-link">Return to BEEVO</Link>
    </div>
  );
}
