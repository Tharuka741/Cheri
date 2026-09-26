import "server-only";
import { sendEmail } from "./send";
import { renderEmailHtml, renderEmailText, type EmailLocale } from "./layout";

/**
 * The two account-deletion emails:
 * - "Confirm account deletion" — the link for accounts with no password
 *   (Google sign-in). Links to /auth/delete-account, which asks for one
 *   more click before deleting anything (email scanners open links).
 * - "Your account has been deleted" — sent to every account after deletion.
 */

const SUPPORT_EMAIL = "support@cheriai.co";

const CONFIRM_COPY: Record<EmailLocale, { subject: string; heading: string; body: string; cta: string; note: string }> = {
  en: {
    subject: "Confirm deleting your Chèri account",
    heading: "Confirm account deletion",
    body:
      "You asked to delete your Chèri account. This permanently deletes your account, your companions and all your conversations. It can't be undone.",
    cta: "Delete my account",
    note: "This link expires in 30 minutes. If you didn't ask for this, ignore this email — nothing will be deleted.",
  },
  si: {
    subject: "ඔබේ Chèri ගිණුම මකා දැමීම තහවුරු කරන්න",
    heading: "ගිණුම මකා දැමීම තහවුරු කරන්න",
    body:
      "ඔබ ඔබේ Chèri ගිණුම මකා දැමීමට ඉල්ලා සිටියා. මෙය ඔබේ ගිණුම, සහකරුවන් සහ සියලු සංවාද ස්ථිරවම මකා දමයි. එය ආපසු හැරවිය නොහැක.",
    cta: "මගේ ගිණුම මකන්න",
    note: "මෙම සබැඳිය විනාඩි 30කින් කල් ඉකුත් වේ. ඔබ මෙය ඉල්ලුවේ නැත්නම්, මෙම විද්‍යුත් තැපෑල නොසලකා හරින්න — කිසිවක් මකා නොදැමේ.",
  },
};

const DELETED_COPY: Record<EmailLocale, { subject: string; heading: string; body: string; backups: string; notYou: string }> = {
  en: {
    subject: "Your Chèri account has been deleted",
    heading: "Your account has been deleted",
    body: "Your Chèri account, your companions and all your conversations have been permanently deleted.",
    backups: "Copies in our encrypted backups are removed automatically as those backups expire.",
    notYou: `If you didn't do this, contact us at ${SUPPORT_EMAIL}.`,
  },
  si: {
    subject: "ඔබේ Chèri ගිණුම මකා දමා ඇත",
    heading: "ඔබේ ගිණුම මකා දමා ඇත",
    body: "ඔබේ Chèri ගිණුම, සහකරුවන් සහ සියලු සංවාද ස්ථිරවම මකා දමා ඇත.",
    backups: "අපගේ සංකේතනය කළ උපස්ථවල ඇති පිටපත් එම උපස්ථ කල් ඉකුත් වන විට ස්වයංක්‍රීයව ඉවත් වේ.",
    notYou: `මෙය ඔබ නොකළේ නම්, ${SUPPORT_EMAIL} හරහා අප අමතන්න.`,
  },
};

/** Returns whether the email was sent — the caller needs to know, since the user is waiting for it. */
export function sendDeletionConfirmEmail(params: { to: string; locale: EmailLocale; confirmUrl: string }): Promise<boolean> {
  const c = CONFIRM_COPY[params.locale];
  const parts = {
    heading: c.heading,
    paragraphs: [c.body],
    button: { label: c.cta, url: params.confirmUrl },
    footnote: c.note,
  };
  return sendEmail({
    to: params.to,
    subject: c.subject,
    html: renderEmailHtml(parts),
    text: renderEmailText(parts),
    kind: "delete-account-confirm",
  });
}

export async function sendAccountDeletedEmail(params: { to: string; locale: EmailLocale }): Promise<void> {
  const c = DELETED_COPY[params.locale];
  const parts = { heading: c.heading, paragraphs: [c.body, c.backups], footnote: c.notYou };
  await sendEmail({
    to: params.to,
    subject: c.subject,
    html: renderEmailHtml(parts),
    text: renderEmailText(parts),
    kind: "account-deleted",
  });
}
