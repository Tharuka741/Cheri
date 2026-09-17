import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy — Chèri" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-16 md:px-0">
      <h1 className="font-display text-4xl font-bold tracking-tight text-text-1">Privacy Policy</h1>
      <div className="mt-8 flex flex-col gap-6 text-base leading-relaxed text-text-2">
        <p>
          Chèri stores your account, companions, and conversations so they&apos;re available whenever
          you sign back in. Your conversations are private to your account — nobody else can read them.
        </p>
        <p>
          You can delete a single conversation, a companion, or every piece of data associated with your
          account at any time from <strong className="text-text-1">You → Delete all data</strong>. Deletion is
          immediate and permanent.
        </p>
        <p>
          Companions are fictional AI characters. Chèri does not share your conversations with third
          parties for advertising purposes.
        </p>
        <p className="text-sm text-text-6">
          This is placeholder policy text for the UI-only build phase — replace with your real privacy
          policy before launch.
        </p>
      </div>
    </div>
  );
}
