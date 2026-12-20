import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getLegalDocument } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";

const document = getLegalDocument("privacy")!;
export const metadata: Metadata = pageMetadata({ title: "Privacy policy", description: document.description, path: "/privacy" });
export default function PrivacyPage() { return <LegalPage document={document} />; }
