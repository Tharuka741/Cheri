import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms — Chèri" };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 md:px-0">
      <h1 className="font-display text-4xl font-bold tracking-tight text-text-1">Terms of Service</h1>
      <div className="mt-8 flex flex-col gap-6 text-base leading-relaxed text-text-2">
        <p>
          Chèri is an 18+ platform. By creating an account you confirm you are at least 18 years old.
          Companions are fictional AI characters — conversations may be flirty in tone but are not intended
          to be explicit.
        </p>
        <p>
          You are responsible for the content you write into a companion&apos;s backstory and messages.
          Don&apos;t use Chèri to harass, impersonate, or harm anyone.
        </p>
        <p className="text-sm text-text-6">
          This is placeholder terms text for the UI-only build phase — replace with your real terms of
          service before launch.
        </p>
      </div>
    </div>
  );
}
