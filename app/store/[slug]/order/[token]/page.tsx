import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderConfirmation } from "@/components/store/order-confirmation";
import { getShowcaseStore } from "@/lib/store/showcase";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Secure order confirmation",
  description: "Verify a saved order request with a private access token. No customer details are included in this page metadata.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OrderConfirmationPage({ params }: { params: Promise<{ slug: string; token: string }> }) {
  const { slug } = await params;
  const store = getShowcaseStore(slug);
  if (!store) notFound();
  // The token stays out of server props, metadata, and JSON-LD; the client reads it from useParams.
  return (
    <div className="container store-page store-private-page">
      <OrderConfirmation storeSlug={store.slug} />
    </div>
  );
}
