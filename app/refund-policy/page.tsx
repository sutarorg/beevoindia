import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getLegalDocument } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";

const document = getLegalDocument("refund-policy")!;
export const metadata: Metadata = pageMetadata({ title: "Refund and cancellation policy", description: document.description, path: "/refund-policy" });
export default function RefundPolicyPage() { return <LegalPage document={document} />; }
