import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { getLegalDocument } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";

const document = getLegalDocument("acceptable-use")!;
export const metadata: Metadata = pageMetadata({ title: "Acceptable use policy", description: document.description, path: "/acceptable-use" });
export default function AcceptableUsePage() { return <LegalPage document={document} />; }
