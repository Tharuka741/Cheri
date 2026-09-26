import "server-only";
import { sendEmail } from "./send";
import { localePrefix, renderEmailHtml, renderEmailText, type EmailLocale } from "./layout";

/**
 * The "you already have an account" email, sent by /api/auth/signup when
 * someone signs up with an address that already belongs to an account.
 *
 * The signup form deliberately shows the same "check your email" screen
 * either way, so it can't be used to find out who has an account. This
 * email is how the real owner still learns what happened: it goes only to
 * the address itself, so only its owner can read it.
 */

const COPY: Record<EmailLocale, { subject: string; heading: string; body: string; login: string; reset: string; ignore: string }> = {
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

/** `siteUrl` must come from getSiteUrl(), never the request Host header. */
export async function sendAccountExistsEmail(params: { to: string; locale: EmailLocale; siteUrl: string }): Promise<void> {
  const c = COPY[params.locale];
  const prefix = localePrefix(params.locale);
  const parts = {
    heading: c.heading,
    paragraphs: [c.body],
    button: { label: c.login, url: `${params.siteUrl}${prefix}/login` },
    secondaryLink: { label: c.reset, url: `${params.siteUrl}${prefix}/reset-password` },
    footnote: c.ignore,
  };
  await sendEmail({
    to: params.to,
    subject: c.subject,
    html: renderEmailHtml(parts),
    text: renderEmailText(parts),
    kind: "account-exists",
  });
}
