import type { Metadata } from "next";
import { LegalMarkdown } from "@/components/legal/legal-markdown";

export const metadata: Metadata = { title: "Terms — Chèri" };

// Text lives in content/legal/terms.md (see content/legal/README.md).
export default function TermsPage() {
  return <LegalMarkdown file="terms.md" />;
}
