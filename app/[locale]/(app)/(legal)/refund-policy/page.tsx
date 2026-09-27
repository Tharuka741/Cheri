import type { Metadata } from "next";
import { LegalMarkdown } from "@/components/legal/legal-markdown";

export const metadata: Metadata = { title: "Refund Policy — Chèri" };

// Text lives in content/legal/refund-policy.md (see content/legal/README.md).
export default function RefundPolicyPage() {
  return <LegalMarkdown file="refund-policy.md" />;
}
