import type { Metadata } from "next";
import { LegalMarkdown } from "@/components/legal/legal-markdown";

export const metadata: Metadata = { title: "Safety Guidelines — Chèri" };

// Text lives in content/legal/safety-guidelines.md (see content/legal/README.md).
export default function SafetyGuidelinesPage() {
  return <LegalMarkdown file="safety-guidelines.md" />;
}
