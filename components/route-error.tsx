"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";

export function RouteError({ reset }: { reset?: () => void }) {
  return (
    <section className="error-page container">
      <p className="eyebrow">Something went wrong</p>
      <h1>We couldn’t load this page.</h1>
      <p>The page did not finish loading. You can try again or return to the BEEVO home page.</p>
      <div className="button-row">
        {reset ? <button type="button" className="button button-primary" onClick={reset}><RefreshCw size={17} aria-hidden="true" /> Try again</button> : null}
        <Link href="/" className="button button-secondary">Back to home</Link>
      </div>
    </section>
  );
}
