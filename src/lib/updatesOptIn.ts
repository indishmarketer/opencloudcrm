import { pool } from "@/lib/db";
import { confirmContactSubscribed, ensureContact, markContactSubscriptionPending, type ContactSource } from "@/lib/contacts";
import { requestOtp } from "@/lib/otp";

/** The "Email me occasional updates" box on write for us, tool submission,
 * review and tool question forms.
 *
 * When the address is already proven (a signed-in account with a verified
 * email), ticking it subscribes straight away. Otherwise it starts the same
 * double opt-in as the newsletter: the contact shows as pending and gets the
 * confirmation email, and only confirming it subscribes them
 * (completeNewsletterVerification). Someone already subscribed, or who
 * unsubscribed before, gets no email and no change. Never throws. */
export async function requestUpdatesOptIn(input: {
  email: string;
  name: string | null;
  source: ContactSource;
  /** Label for the contact's source list and the newsletter row. */
  label: string;
  verified?: boolean;
}): Promise<void> {
  try {
    const email = input.email.trim().toLowerCase();
    const contactId = await ensureContact({ email, name: input.name, source: input.source, sourceDetail: input.label });
    if (!contactId) return;
    const current = await pool.query<{ marketing_status: string; verified: boolean | null; unsubscribed_at: Date | null }>(
      `SELECT c.marketing_status, n.verified, n.unsubscribed_at
       FROM contacts c LEFT JOIN newsletter_subscribers n ON n.email = c.normalized_email
       WHERE c.id = $1`,
      [contactId],
    );
    const row = current.rows[0];
    if (!row || row.marketing_status === "subscribed" || row.marketing_status === "unsubscribed" || row.unsubscribed_at || row.verified) return;
    if (input.verified) {
      await confirmContactSubscribed(email);
      return;
    }
    const user = await pool.query<{ id: number }>("SELECT id FROM users WHERE lower(email) = $1", [email]);
    await pool.query(
      `INSERT INTO newsletter_subscribers (email, name, source, verified, user_id)
       VALUES ($1, $2, $3, false, $4)
       ON CONFLICT (email) DO UPDATE SET name = COALESCE(newsletter_subscribers.name, EXCLUDED.name),
         user_id = COALESCE(newsletter_subscribers.user_id, EXCLUDED.user_id)`,
      [email, input.name, input.label.slice(0, 100), user.rows[0]?.id ?? null],
    );
    await markContactSubscriptionPending(email);
    await requestOtp(email, "newsletter", {});
  } catch (error) {
    console.error(`updates opt-in (${input.label}) failed (non-fatal):`, error);
  }
}

/** Form value to boolean: JSON true, or "true"/"on" from FormData. */
export function optInValue(value: unknown): boolean {
  return value === true || value === "true" || value === "on";
}
