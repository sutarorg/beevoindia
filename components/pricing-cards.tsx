import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { formatPrice, planFeatures, plans } from "@/lib/site";
import { cn } from "@/lib/utils";

export function PricingCards({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn("pricing-grid", compact && "pricing-grid-compact")}>
      {plans.map((plan) => (
        <article className="pricing-card" key={plan.id}>
          <div className="pricing-card-top">
            <p className="plan-term">{plan.term}</p>
            <h3>{formatPrice(plan.price)}</h3>
            <p className="plan-price-note">one-time payment</p>
          </div>
          <p className="plan-description">{plan.description}</p>
          <ul className="feature-list">
            {planFeatures.map((feature) => (
              <li key={feature}><Check size={16} aria-hidden="true" />{feature}</li>
            ))}
          </ul>
          <Link href="/signup" className="button button-secondary button-full">
            Choose {plan.term} <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
          <p className="plan-renewal-note">Manual renewal · no free trial</p>
        </article>
      ))}
    </div>
  );
}
