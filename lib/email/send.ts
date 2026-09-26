import "server-only";

/**
 * Sends one email through Resend's HTTP API — used for the emails
 * Supabase's own mailer has no template for (account exists, account
 * deletion). Needs RESEND_API_KEY; without it nothing is sent and a
 * warning is logged once. Never throws: returns whether the send succeeded.
 */

const FROM = process.env.EMAIL_FROM?.trim() || "Cheri <noreply@cheriai.co>";

let warnedNotConfigured = false;

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Short label for log lines, e.g. "account-exists". */
  kind: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (!warnedNotConfigured) {
      warnedNotConfigured = true;
      console.warn("[email] RESEND_API_KEY not set — app-sent emails are skipped.");
    }
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });
    if (!res.ok) {
      console.error(`[email] ${params.kind} send failed:`, res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[email] ${params.kind} send failed:`, err);
    return false;
  }
}
