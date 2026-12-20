import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";

export default function NotFound() {
  return (
    <section className="error-page container">
      <p className="eyebrow">404 · Page not found</p>
      <h1>This page isn’t in the catalogue.</h1>
      <p>The link may be old or the address may be mistyped. Return home or browse the seller guides and FAQs.</p>
      <div className="button-row">
        <Link href="/" className="button button-primary"><ArrowLeft size={17} aria-hidden="true" /> Back to home</Link>
        <Link href="/blog" className="button button-secondary"><Search size={17} aria-hidden="true" /> Browse guides</Link>
      </div>
    </section>
  );
}
