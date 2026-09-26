import "server-only";

export type EmailLocale = "en" | "si";

export function localePrefix(locale: EmailLocale): string {
  return locale === "si" ? "/si" : "";
}

/**
 * Shared HTML shell for app-sent emails: dark card, heading, paragraphs,
 * an optional pink button, optional secondary link, and a small footnote.
 * All text passed in is our own copy (never user input), so it isn't escaped.
 */
export function renderEmailHtml(parts: {
  heading: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  secondaryLink?: { label: string; url: string };
  footnote?: string;
}): string {
  const paragraphs = parts.paragraphs
    .map((p) => `<p style="margin:0 0 20px;font-size:16px;line-height:1.6;color:#d9c7d3">${p}</p>`)
    .join("");
  const button = parts.button
    ? `<a href="${parts.button.url}" style="display:inline-block;margin-top:8px;background:#ff2e93;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:999px">${parts.button.label}</a>`
    : "";
  const secondary = parts.secondaryLink
    ? `<p style="margin:24px 0 0;font-size:15px"><a href="${parts.secondaryLink.url}" style="color:#ff7fbb">${parts.secondaryLink.label}</a></p>`
    : "";
  const footnote = parts.footnote
    ? `<p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#8c7a87">${parts.footnote}</p>`
    : "";
  return `<!doctype html>
<html><body style="margin:0;background:#08050a;font-family:Helvetica,Arial,sans-serif;color:#f5eaf1">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#140c1a;border:1px solid #2a1f30;border-radius:20px;padding:36px 32px">
        <tr><td>
          <h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#ffffff">${parts.heading}</h1>
          ${paragraphs}${button}${secondary}${footnote}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export function renderEmailText(parts: {
  heading: string;
  paragraphs: string[];
  button?: { label: string; url: string };
  secondaryLink?: { label: string; url: string };
  footnote?: string;
}): string {
  const lines = [parts.heading, "", ...parts.paragraphs.flatMap((p) => [p, ""])];
  if (parts.button) lines.push(`${parts.button.label}: ${parts.button.url}`);
  if (parts.secondaryLink) lines.push(`${parts.secondaryLink.label}: ${parts.secondaryLink.url}`);
  if (parts.footnote) lines.push("", parts.footnote);
  return lines.join("\n") + "\n";
}
