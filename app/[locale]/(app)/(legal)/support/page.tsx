import type { Metadata } from "next";

export const metadata: Metadata = { title: "Support — Chèri" };

export default function SupportPage() {
  return (
    <>
      <p>Need a hand? We&apos;re here to help.</p>
      <h2>Account and data</h2>
      <p>
        You can change your language and preferences from <strong>You → Settings</strong>, and delete a
        conversation, a companion, or all of your data from <strong>You</strong>.
      </p>
      <h2>Contact us</h2>
      <p>
        For anything else, email <a href="mailto:support@cheriai.co">support@cheriai.co</a>.
      </p>
      <p className="text-sm text-text-6">
        This is placeholder support text — confirm the contact address and replace before launch.
      </p>
    </>
  );
}
