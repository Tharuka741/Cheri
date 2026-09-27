import type { Metadata } from "next";
import { LegalMarkdown } from "@/components/legal/legal-markdown";

export const metadata: Metadata = { title: "Privacy Policy — Chèri" };

// Text lives in content/legal/privacy.md (see content/legal/README.md).
export default function PrivacyPage() {
  return <LegalMarkdown file="privacy.md" />;
}
