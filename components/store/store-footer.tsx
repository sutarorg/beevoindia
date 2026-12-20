import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { Store } from "@/lib/store/contracts";

export function StoreFooter({ store }: { store: Store }) {
  return (
    <footer className="store-footer">
      <div className="container store-footer-inner">
        <div>
          <strong>{store.name}</strong>
          <p>{store.serverBacked ? "Order requests are reviewed by the seller. BEEVO does not collect customer-order payments." : "Showcase preview only. Products, prices, variants, and availability are not live inventory."}</p>
        </div>
        <div className="store-footer-links">
          <span><ShieldCheck size={16} aria-hidden="true" />Guest order requests</span>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/">BEEVO</Link>
        </div>
      </div>
    </footer>
  );
}
