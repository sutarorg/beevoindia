import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckoutView } from "@/components/store/checkout-view";
import { getShowcaseStore } from "@/lib/store/showcase";

export const metadata: Metadata = {
  title: "Guest order request",
  description: "Guest checkout for a physical-product order request. No customer-order payment is collected by BEEVO.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function CheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = getShowcaseStore(slug);
  if (!store) notFound();
  return (
    <div className="container store-page store-private-page">
      <CheckoutView storeSlug={store.slug} serverBacked={store.serverBacked} />
    </div>
  );
}
