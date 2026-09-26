import "server-only";

/**
 * The "you already have an account" email, sent by /api/auth/signup when
 * someone signs up with an address that already belongs to an account.
 *
 * The signup form deliberately shows the same "check your email" screen
 * either way, so it can't be used to find out who has an account. This
 * email is how the real owner still learns what happened: it goes only to
 * the address itself, so only its owner can read it.
 *
 * Sent through Resend's HTTP API directly (not Supabase's mailer, which
 * has no template for this case). Needs RESEND_API_KEY; without it, the
 * email is skipped with a warning, same fail-open stance as lib/rate-limit.ts.
 */

type Locale = "en" | "si";

const FROM = process.env.EMAIL_FROM?.trim() || "Cheri <noreply@cheriai.co>";

const COPY: Record<
  Locale,
  { subject: string; heading: string; body: string; login: string; reset: string; ignore: string }
> = {
  en: {
    subject: "You already have a Chèri account",
    heading: "You already have an account",
    body:
      "Someone just tried to create a Chèri account with this email address. If that was you, good news — you already have one. Log in with your password, or with Google if that's how you signed up.",
    login: "Log in",
    reset: "Forgot your password? Reset it",
    ignore: "If this wasn't you, you can ignore this email. Your account hasn't been changed.",
  },
  si: {
    subject: "ඔබට දැනටමත් Chèri ගිණුමක් තිබේ",
    heading: "ඔබට දැනටමත් ගිණුමක් තිබේ",
    body:
      "මෙම විද්‍යුත් තැපැල් ලිපිනයෙන් කවුරුන් හෝ Chèri ගිණුමක් සෑදීමට උත්සාහ කළා. එය ඔබ නම්, ඔබට දැනටමත් ගිණුමක් තිබේ. ඔබේ මුරපදයෙන් පිවිසෙන්න, නැතහොත් ඔබ Google හරහා ලියාපදිංචි වූයේ නම් Google සමඟ පිවිසෙන්න.",
    login: "පිවිසෙන්න",
    reset: "මුරපදය අමතකද? එය යළි පිහිටුවන්න",
    ignore: "මෙය ඔබ නොවේ නම්, මෙම විද්‍යුත් තැපෑල නොසලකා හරින්න. ඔබේ ගිණුමේ කිසිදු වෙනසක් සිදු වී නැත.",
  },
};

function renderHtml(c: (typeof COPY)[Locale], loginUrl: string, resetUrl: string): string {
  return `<!doctype html>
<html><body style="margin:0;background:#08050a;font-family:Helvetica,Arial,sans-serif;color:#f5eaf1">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#140c1a;border:1px solid #2a1f30;border-radius:20px;padding:36px 32px">
        <tr><td>
          <h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#ffffff">${c.heading}</h1>
          <p style="margin:0 0 28px;font-size:16px;line-height:1.6;color:#d9c7d3">${c.body}</p>
          <a href="${loginUrl}" style="display:inline-block;background:#ff2e93;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:999px">${c.login}</a>
          <p style="margin:24px 0 0;font-size:15px"><a href="${resetUrl}" style="color:#ff7fbb">${c.reset}</a></p>
          <p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#8c7a87">${c.ignore}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

function renderText(c: (typeof COPY)[Locale], loginUrl: string, resetUrl: string): string {
  return `${c.heading}\n\n${c.body}\n\n${c.login}: ${loginUrl}\n${c.reset}: ${resetUrl}\n\n${c.ignore}\n`;
}

let warnedNotConfigured = false;

/**
 * `siteUrl` must come from configuration, never from the request's Host
 * header — this email's links would otherwise be attacker-controllable.
 * Never throws: a failed send is logged, and the signup response is the
 * same either way.
 */
export async function sendAccountExistsEmail(params: {
  to: string;
  locale: Locale;
  siteUrl: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (!warnedNotConfigured) {
      warnedNotConfigured = true;
      console.warn("[email] RESEND_API_KEY not set — skipping the 'account already exists' email.");
    }
    return;
  }

  const prefix = params.locale === "si" ? "/si" : "";
  const loginUrl = `${params.siteUrl}${prefix}/login`;
  const resetUrl = `${params.siteUrl}${prefix}/reset-password`;
  const c = COPY[params.locale];

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [params.to],
        subject: c.subject,
        html: renderHtml(c, loginUrl, resetUrl),
        text: renderText(c, loginUrl, resetUrl),
      }),
    });
    if (!res.ok) {
      console.error("[email] account-exists send failed:", res.status, await res.text());
    }
  } catch (err) {
    console.error("[email] account-exists send failed:", err);
  }
}
