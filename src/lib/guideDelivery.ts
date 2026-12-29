import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/escapeHtml";
import { FREE_GUIDE_CONTENT } from "@/lib/freeGuideContent";
import { SITE_URL } from "@/lib/siteMeta";
import { getFollowUpCourse } from "@/lib/followUpCourse";
import { emailButton, EMAIL_COLORS as C } from "@/lib/emailShell";

/** The free guide goes out immediately, with no code to type first. The
 * download link is tracked, so opening it is what proves the inbox is real
 * and promotes the contact to a verified lead. That means the link has to
 * be the obvious thing to click, and the file must not be reachable any
 * other way from the popup. */
export async function sendGuideDocumentEmail(input: {
  email: string;
  name: string;
  token: string;
}) {
  const firstName = escapeHtml(input.name.trim().split(/\s+/)[0] || "there");
  const title = escapeHtml(FREE_GUIDE_CONTENT.title);
  const downloadUrl = `${SITE_URL}/api/guide/download?t=${encodeURIComponent(input.token)}`;

  // Only when it is actually published and buyable. A dead link in the
  // one email everybody opens is worse than no offer at all.
  const course = await getFollowUpCourse().catch(() => null);
  // Mentioned the way a person would in a normal email: one short paragraph
  // and a plain link, not a boxed ad.
  const courseBlock = course
    ? `
      <p>If you would rather watch me do it, I recorded the whole thing in <strong>${escapeHtml(course.title)}</strong>${course.priceLabel ? ` (${escapeHtml(course.priceLabel)})` : ""}.${course.subtitle ? ` ${escapeHtml(course.subtitle)}` : ""} <a href="${escapeHtml(`${SITE_URL}${course.url}?g=${encodeURIComponent(input.token)}`)}">See what is inside</a>.</p>`
    : "";

  return sendEmail({
    to: input.email,
    subject: `Your guide: ${FREE_GUIDE_CONTENT.title}`,
    html: `
      <p>Hi ${firstName},</p>
      <p>Here is the guide you asked for, <strong>${title}</strong>. It is 8 pages and you can read it in about ten minutes.</p>
      ${emailButton(downloadUrl, "Open your guide")}
      <p>Inside you will find:</p>
      <ul>
        <li>The three things you actually need, and what each one really costs</li>
        <li>What a server is and what an API key is, explained without jargon</li>
        <li>Every service I use and what I pay for it</li>
        <li>The exact first prompt to give your AI agent today</li>
      </ul>
      <p>Open it now while you have this email in front of you. I only send this link once, so if it gets buried you will have to ask for it again.</p>
      ${courseBlock}
      <p>Read it when you have a quiet twenty minutes. If something does not land, or you try it and hit a wall, just reply to this email and tell me what happened. I read every one.</p>
      <p>Thanks and regards,<br>Shubho<br>Indish Marketer</p>
      <p style="font-size:12px;color:${C.inkSoft};">Button not working? Paste this into your browser:<br>${escapeHtml(downloadUrl)}</p>
    `,
    category: "fixed",
  });
}
