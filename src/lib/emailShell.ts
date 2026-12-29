import { SITE_NAME, SITE_URL } from "@/config/brand";

// The single wrapper every outgoing email passes through (applied inside
// sendEmail(), not per call site) -- turns a content fragment into a full,
// branded HTML document with a real <head>.
//
// Branding lives here, once, so every message (verification codes, course
// access, the guide, workflows, newsletters, and anything added later) gets
// the same frame without each template repeating it: a pale sky page, a
// white card, and a sky-blue header band that ends in a soft row of white
// "cloud" puffs -- the site's sky theme, drawn with CSS only, so it shows
// even with images blocked. Outlook desktop cannot round the puffs, so it
// gets a plain band instead (the mso conditionals).
//
// [data-ogsc]/[data-ogsb] are Gmail's own markers on elements it has
// auto-dark-mode-inverted -- targeting them is the standard, documented
// way to force colors back for an email that's meant to always be light.

export const EMAIL_COLORS = {
  ink: "#0e1b2e",
  inkSoft: "#55637a",
  accent: "#2667cf",
  page: "#eef4fb",
  line: "#dde6f1",
  skyTop: "#2a74d6",
  skyMid: "#4c95e8",
  skyBottom: "#8ec3f3",
} as const;

/** A row of white circles of varying size, clipped to their tops, so the
 * header band's bottom edge reads as a line of clouds. Widths add up past
 * 600px and the row is clipped, so it fills any card width. */
function cloudPuffs(): string {
  const puffs: Array<[number, number]> = [
    [70, 14], [56, 4], [84, 18], [62, 8], [76, 16], [58, 2], [88, 20], [64, 10], [72, 14], [60, 6], [80, 18], [66, 8],
  ];
  return puffs
    .map(
      ([size, top]) =>
        `<span style="display:inline-block;width:${size}px;height:${size}px;margin-top:${top}px;border-radius:50%;background:#ffffff;vertical-align:top;"></span>`
    )
    .join("");
}

export function wrapEmailHtml(bodyHtml: string): string {
  const c = EMAIL_COLORS;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title></title>
<style>
  body, table, td { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  body { margin: 0; padding: 0; width: 100% !important; background: ${c.page}; }
  img { border: 0; outline: none; text-decoration: none; max-width: 100%; height: auto; }
  .email-body a { color: ${c.accent}; }
  .email-body h1, .email-body h2, .email-body h3 { color: ${c.ink}; line-height: 1.3; }
  @media only screen and (max-width: 600px) {
    .email-container { width: 100% !important; border-radius: 0 !important; }
    .email-pad { padding-left: 22px !important; padding-right: 22px !important; }
  }
  [data-ogsc] .force-text, [data-ogsc] .force-text * { color: ${c.ink} !important; }
  [data-ogsc] .email-brand { color: #ffffff !important; }
</style>
</head>
<body style="margin:0;padding:0;background:${c.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.page}" style="background:${c.page};">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" class="email-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border:1px solid ${c.line};border-radius:20px;overflow:hidden;">
        <tr>
          <td class="email-pad" bgcolor="${c.skyTop}" style="background-color:${c.skyTop};background-image:linear-gradient(180deg,${c.skyTop} 0%,${c.skyMid} 55%,${c.skyBottom} 100%);padding:28px 32px 18px;font-family:Helvetica,Arial,sans-serif;">
            <a href="${SITE_URL}" class="email-brand" style="font-size:20px;font-weight:800;letter-spacing:-0.3px;color:#ffffff;text-decoration:none;">${SITE_NAME}</a>
          </td>
        </tr>
        <tr>
          <td bgcolor="${c.skyBottom}" style="background-color:${c.skyBottom};padding:0;font-size:0;line-height:0;">
            <!--[if !mso]><!--><div style="height:30px;overflow:hidden;white-space:nowrap;font-size:0;line-height:0;">${cloudPuffs()}</div><!--<![endif]-->
            <!--[if mso]><div style="height:14px;line-height:14px;font-size:0;">&nbsp;</div><![endif]-->
          </td>
        </tr>
        <tr>
          <td class="email-body email-pad force-text" style="padding:8px 32px 32px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.7;color:${c.ink};">
            ${bodyHtml}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** A bulletproof button for hand-written emails: a filled table cell, so it
 * renders as a button even where CSS padding on links is ignored. */
export function emailButton(href: string, label: string): string {
  const c = EMAIL_COLORS;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0;"><tr><td bgcolor="${c.accent}" style="background:${c.accent};border-radius:12px;"><a href="${href}" style="display:inline-block;padding:14px 28px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">${label}</a></td></tr></table>`;
}
