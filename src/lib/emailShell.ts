// The single wrapper every outgoing email passes through (applied inside
// sendEmail(), not per call site) -- turns a content fragment into a full
// HTML document with a real <head>.
//
// It is deliberately plain: no header band, no card, no fixed width. One-to-
// one emails (verification, course access, the guide, follow-ups) should
// read like a person typed them in Gmail. A fixed 600px table made the Gmail
// app zoom the whole message out on phones, so the text rendered tiny; a
// fluid block with a max-width reads at normal size everywhere. Newsletters
// and builder emails bring their own layout inside this same wrapper.

export const EMAIL_COLORS = {
  ink: "#1f2328",
  inkSoft: "#57606a",
  accent: "#2667cf",
  line: "#dde6f1",
  soft: "#f3f7fc",
} as const;

export function wrapEmailHtml(bodyHtml: string): string {
  const c = EMAIL_COLORS;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title></title>
<style>
  body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  img { border: 0; max-width: 100%; height: auto; }
  a { color: ${c.accent}; }
</style>
</head>
<body style="margin:0;padding:0;">
<div style="max-width:600px;padding:16px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:${c.ink};">
${bodyHtml}
</div>
</body>
</html>`;
}

/** A small, soft button for the one action in an email (confirm, open the
 * guide, start the course). A filled table cell, so it still looks like a
 * button where CSS padding on links is ignored. */
export function emailButton(href: string, label: string): string {
  const c = EMAIL_COLORS;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0;"><tr><td bgcolor="${c.accent}" style="background:${c.accent};border-radius:10px;"><a href="${href}" style="display:inline-block;padding:11px 22px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">${label}</a></td></tr></table>`;
}
