import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderConfirmation } from "@/components/store/order-confirmation";
import { resolveStore } from "@/lib/backend/store-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Secure order confirmation",
  description: "Open a saved order request with a secure browser session. No customer details are included in this page metadata.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function OrderConfirmationPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ reference?: string | string[] }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const reference = typeof query.reference === "string" ? query.reference : "";
  const store = await resolveStore(slug);
  if (!store) notFound();
  return (
    <div className="container store-page store-private-page">
      <OrderConfirmation storeSlug={store.slug} reference={reference} />
    </div>
  );
}
