import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getCheckoutRegion, accountPhone } from "@/lib/checkoutRegion";
import { getPaypalClientId, createPaypalOrder } from "@/lib/paypal";
import { consumeRateLimit, privateRateLimitKey } from "@/lib/rateLimit";
import { getDirectoryListingPrice } from "@/lib/directoryListingPrice";
import { SITE_NAME } from "@/config/brand";
import { findSubmissionByToken } from "@/lib/directorySubmissions";
import {
  attachDirectoryListingProviderOrder,
  expireDirectoryListingOrder,
  isPayableListingStatus,
  reserveDirectoryListingOrder,
} from "@/lib/directoryListingPayments";

const Schema = z
  .object({
    toolId: z.number().int().positive().optional(),
    submissionToken: z.string().min(24).max(128).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  const session = await getSession();
  const parsed = Schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid listing." }, { status: 400 });

  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "unknown";
  const viaToken = Boolean(parsed.data.submissionToken);

  let tool: {
    id: number;
    name: string;
    status: string;
    listing_tier: string;
    paid_at: string | Date | null;
    user_id: number | null;
    submitter_email: string | null;
  } | null = null;

  if (parsed.data.submissionToken) {
    const found = await findSubmissionByToken(parsed.data.submissionToken);
    if (!found) return NextResponse.json({ error: "Submission link expired or invalid." }, { status: 401 });
    tool = {
      id: found.id,
      name: found.name,
      status: found.status,
      listing_tier: found.listing_tier,
      paid_at: found.paid_at,
      user_id: found.submitted_by_user_id,
      submitter_email: found.submitter_email,
    };
  } else if (session && parsed.data.toolId) {
    const result = await pool.query(
      `SELECT id, name, status, listing_tier, paid_at, submitted_by_user_id AS user_id, submitter_email
       FROM directory_tools WHERE id = $1 AND submitted_by_user_id = $2`,
      [parsed.data.toolId, session.userId],
    );
    tool = result.rows[0] ?? null;
  } else {
    return NextResponse.json({ error: "Missing listing verification." }, { status: 401 });
  }

  const rlKey = session
    ? `directory-listing-paypal:${session.userId}`
    : `directory-listing-paypal-ip:${privateRateLimitKey(ip)}`;
  if (!(await consumeRateLimit(rlKey, 15, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many checkout attempts." }, { status: 429 });
  }
  if ((await getCheckoutRegion(session?.userId ?? null)).method !== "paypal") {
    return NextResponse.json({ error: "PayPal is not available for your checkout region." }, { status: 400 });
  }
  if (!getPaypalClientId()) return NextResponse.json({ error: "PayPal is not available right now." }, { status: 503 });

  if (!tool || tool.listing_tier !== "paid") return NextResponse.json({ error: "Paid listing not found." }, { status: 404 });
  if (tool.paid_at) return NextResponse.json({ error: "This listing is already paid." }, { status: 409 });
  if (!isPayableListingStatus(tool.status)) {
    return NextResponse.json({ error: "This listing cannot be paid for right now." }, { status: 409 });
  }

  const { usd } = await getDirectoryListingPrice();
  const reserved = await reserveDirectoryListingOrder({
    toolId: tool.id,
    userId: session?.userId ?? tool.user_id ?? null,
    submitterEmail: tool.submitter_email || session?.email || null,
    viaToken,
    provider: "paypal",
    amountMinor: usd * 100,
    currency: "USD",
  });
  if (reserved.state === "paid") return NextResponse.json({ error: "This listing is already paid." }, { status: 409 });
  if (reserved.state === "busy") return NextResponse.json({ error: "Checkout is already starting. Please wait a moment and try again." }, { status: 409 });
  if (reserved.state === "reuse") return NextResponse.json({ orderId: reserved.order.provider_order_id });

  try {
    const orderId = await createPaypalOrder({
      amountUsd: usd,
      customId: `directory-listing:${reserved.order.id}`,
      description: `${SITE_NAME} directory listing: ${tool.name}`,
      requestId: `directory-listing-${reserved.order.id}`,
      payerEmail: tool.submitter_email || session?.email || undefined,
      payerPhone: session ? await accountPhone(session.userId) : undefined,
    });
    await attachDirectoryListingProviderOrder(reserved.order.id, orderId);
    return NextResponse.json({ orderId });
  } catch (error) {
    await expireDirectoryListingOrder(reserved.order.id);
    console.error("PayPal directory listing order failed:", error);
    return NextResponse.json({ error: "We could not reach PayPal to start checkout. Please try again." }, { status: 502 });
  }
}
