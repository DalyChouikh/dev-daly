import { intlFormat } from "date-fns";
import type { ContactForm } from "./types";

/** The portfolio's colours. Mail apps read no CSS variables, so they are repeated from app/portfolio.css. */
const INK = "#17122b";
const PAPER = "#ffffff";
const YELLOW = "#ffc83d";
const QUIET = "#5c5478";
const LINE = `3px solid ${INK}`;
/** Mail apps rarely load web fonts, so headings use the closest one that computers already have. */
const DISPLAY = "Grandstander,'Trebuchet MS',Arial,sans-serif";
const BODY = "Arial,Helvetica,sans-serif";
/** Keeps a very long name or address inside the letter. */
const WRAP = "overflow-wrap:anywhere;word-break:break-word;";

/** The mailbox that opens once. It carries the headline in the portfolio's own typeface. */
const PICTURE = { path: "/brand/email-mailbox.gif", width: 600, height: 232 } as const;
const HEADLINE = "You’ve got something to open.";
/** How much of the message shows next to the subject in the inbox. */
const PREVIEW_LENGTH = 140;
const TIME_ZONE = { id: "Africa/Tunis", name: "Tunis time" } as const;

/** Optional, shared rendering context for a delivered email or a static specimen. */
export interface ContactEmailOptions {
  receivedAt?: Date;
  siteUrl?: string;
}

/** Escapes submitted text and attribute values without shortening their content. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Returns a public HTTPS origin; malformed, credentialed and local URLs are omitted. */
function getPortfolioOrigin(value: string | undefined): string | null {
  if (!value || /[\u0000-\u0020\u007f<>"'\\]/u.test(value)) return null;

  try {
    const url = new URL(value);
    const hostname = url.hostname.replace(/\.$/u, "").toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (
      !hostname.includes(".") ||
      /\.(localhost|local|internal)$/u.test(hostname)
    )
      return null;
    // Numeric hosts and IP literals are not public portfolio domain names.
    if (/^[\d.]+$/u.test(hostname) || hostname.includes(":")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** When the message arrived, on Daly's clock: the server's own is set to UTC. */
function describeTime(receivedAt: Date): string {
  const time = intlFormat(
    receivedAt,
    { dateStyle: "full", timeStyle: "short", timeZone: TIME_ZONE.id },
    { locale: "en-GB" },
  );
  return `${time}, ${TIME_ZONE.name}`;
}

/** The first words of the message, for the line that inboxes show beside the subject. */
function previewOf(message: string): string {
  const line = Array.from(message.replace(/\s+/gu, " ").trim());
  return line.length > PREVIEW_LENGTH
    ? `${line.slice(0, PREVIEW_LENGTH).join("")}…`
    : line.join("");
}

/** Reads the shared context once, so both versions of the email say the same. */
function readContext({ siteUrl, receivedAt }: ContactEmailOptions) {
  return {
    origin: getPortfolioOrigin(siteUrl ?? process.env.NEXT_PUBLIC_APP_URL),
    time: describeTime(receivedAt ?? new Date()),
  };
}

/** Builds the letter that tells Daly about a message, with inline styles and fluid tables that mail apps understand. */
export function buildContactEmailHtml(
  form: ContactForm,
  options: ContactEmailOptions = {},
): string {
  const { origin, time } = readContext(options);
  const name = escapeHtml(form.name);
  const email = escapeHtml(form.email);
  const replyUrl = escapeHtml(`mailto:${encodeURIComponent(form.email)}`);
  const message = escapeHtml(form.message).replace(/\r\n|\r|\n/g, "<br>");
  const headline = origin
    ? `<img src="${escapeHtml(origin)}${PICTURE.path}" width="${PICTURE.width}" height="${PICTURE.height}" alt="${HEADLINE}" style="display:block;width:100%;height:auto;border:0;border-radius:16px 16px 0 0;">`
    : `<span style="display:block;padding:32px 28px;">${HEADLINE}</span>`;
  const source = origin
    ? `From the contact form on <a href="${escapeHtml(origin)}" style="color:${QUIET};text-decoration:underline;">${escapeHtml(new URL(origin).host)}</a>`
    : "From the contact form on your portfolio";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${HEADLINE}</title>
</head>
<body bgcolor="${PAPER}" style="margin:0;padding:0;background-color:${PAPER};color:${INK};font-family:${BODY};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(previewOf(form.message))}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="width:100%;max-width:606px;table-layout:fixed;border-collapse:separate;border:${LINE};border-radius:20px;background-color:${PAPER};">
          <tr>
            <td bgcolor="${YELLOW}" style="background-color:${YELLOW};border-bottom:${LINE};border-radius:16px 16px 0 0;">
              <h1 style="margin:0;font-family:${DISPLAY};font-size:32px;line-height:36px;font-weight:800;color:${INK};">${headline}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 0;">
              <p dir="auto" style="margin:0;font-family:${DISPLAY};font-size:26px;line-height:32px;font-weight:800;${WRAP}">${name}</p>
              <p style="margin:4px 0 0;font-size:16px;line-height:24px;${WRAP}"><a href="${replyUrl}" style="color:${INK};text-decoration:underline;">${email}</a></p>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 28px 0;">
              <p dir="auto" style="margin:0;font-size:17px;line-height:28px;${WRAP}">${message}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 30px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
                <tr>
                  <td bgcolor="${YELLOW}" style="background-color:${YELLOW};border:${LINE};border-radius:14px;">
                    <a href="${replyUrl}" style="display:inline-block;padding:12px 22px;font-family:${DISPLAY};font-size:18px;line-height:22px;font-weight:800;text-decoration:none;color:${INK};">Write back</a>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0;font-size:14px;line-height:22px;color:${QUIET};${WRAP}">You can also reply to this email. It goes straight to ${email}.</p>
            </td>
          </tr>
        </table>
        <p style="margin:16px 0 0;font-size:14px;line-height:22px;color:${QUIET};">${source}<br>${time}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Builds the plain-text version, for mail apps that show no HTML. */
export function buildContactEmailText(
  form: ContactForm,
  options: ContactEmailOptions = {},
): string {
  const { origin, time } = readContext(options);
  const source = origin ?? "your portfolio";

  return `${HEADLINE}

From: ${form.name}
Email: ${form.email}

${form.message}

--
You can also reply to this email. It goes straight to ${form.email}.
From the contact form on ${source}
${time}
`;
}
