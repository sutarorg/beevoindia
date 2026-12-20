import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getLegalDocument } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";

const document = getLegalDocument("terms")!;
export const metadata: Metadata = pageMetadata({ title: "Terms of use", description: document.description, path: "/terms" });
export default function TermsPage() { return <LegalPage document={document} />; }
