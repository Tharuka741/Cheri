import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy — Chèri" };

export default function PrivacyPage() {
  return (
    <>
      <p>
        Chèri stores your account, companions, and conversations so they&apos;re available whenever
        you sign back in. Your conversations are private to your account — nobody else can read them.
      </p>
      <p>
        You can delete a single conversation, a companion, or every piece of data associated with your
        account at any time from <strong>You → Delete all data</strong>. Deletion is immediate and
        permanent.
      </p>
      <p>
        Companions are fictional AI characters. Chèri does not share your conversations with third
        parties for advertising purposes.
      </p>
      <p className="text-sm text-text-6">
        This is placeholder policy text — replace with your real privacy policy before launch.
      </p>
    </>
  );
}
