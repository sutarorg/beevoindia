import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TrackingView } from "@/components/store/tracking-view";
import { resolveStore } from "@/lib/backend/store-service";

export const metadata: Metadata = {
  title: "Track an order request",
  description: "Track a saved order request using both its reference and private access token. Reference-only lookups do not reveal customer details.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function TrackingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await resolveStore(slug);
  if (!store) notFound();
  return (
    <div className="container store-page store-private-page">
      <TrackingView storeSlug={store.slug} />
    </div>
  );
}
