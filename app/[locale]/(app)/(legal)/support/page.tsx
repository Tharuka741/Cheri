import type { Metadata } from "next";

export const metadata: Metadata = { title: "Support — Chèri" };

export default function SupportPage() {
  return (
    <>
      <p>Need a hand? We&apos;re here to help.</p>
      <h2>Account and data</h2>
      <p>
        You can change your language and preferences from <strong>You → Settings</strong>, and delete a
        conversation, a companion, or your whole account from <strong>You</strong>.
      </p>
      <h2>Contact us</h2>
      <p>
        For anything else, email <a href="mailto:support@cheriai.co">support@cheriai.co</a> or call{" "}
        <a href="tel:+15595231395">+1 (559) 523-1395</a>.
      </p>
    </>
  );
}
