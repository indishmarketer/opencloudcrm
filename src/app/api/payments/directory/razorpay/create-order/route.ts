import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { consumeRateLimit, privateRateLimitKey } from "@/lib/rateLimit";
import { getCheckoutRegion } from "@/lib/checkoutRegion";
import { getDirectoryListingPrice } from "@/lib/directoryListingPrice";
import { chargeAmount } from "@/lib/priceQuote";
import { createRazorpayOrder, getRazorpayKeyId } from "@/lib/razorpay";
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
    quote: z.string().max(1000).optional(),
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
    ? `directory-listing-razorpay:${session.userId}`
    : `directory-listing-razorpay-ip:${privateRateLimitKey(ip)}`;
  if (!(await consumeRateLimit(rlKey, 15, 10 * 60 * 1000))) {
    return NextResponse.json({ error: "Too many checkout attempts." }, { status: 429 });
  }
  if ((await getCheckoutRegion(session?.userId ?? null)).method !== "razorpay") {
    return NextResponse.json({ error: "Razorpay is not available for your checkout region." }, { status: 400 });
  }
  const keyId = getRazorpayKeyId();
  if (!keyId) return NextResponse.json({ error: "Razorpay is not available right now." }, { status: 503 });

  if (!tool || tool.listing_tier !== "paid") return NextResponse.json({ error: "Paid listing not found." }, { status: 404 });
  if (tool.paid_at) return NextResponse.json({ error: "This listing is already paid." }, { status: 409 });
  if (!isPayableListingStatus(tool.status)) {
    return NextResponse.json({ error: "This listing cannot be paid for right now." }, { status: 409 });
  }

  const { prices } = await getDirectoryListingPrice();
  const rupees = chargeAmount("INR", tool.id, prices, parsed.data.quote);
  if (rupees == null || !Number.isInteger(rupees) || rupees <= 0) {
    return NextResponse.json({ error: "Could not determine the INR price. Please try again." }, { status: 503 });
  }
  const amountPaise = rupees * 100;
  const reserved = await reserveDirectoryListingOrder({
    toolId: tool.id,
    userId: session?.userId ?? tool.user_id ?? null,
    submitterEmail: tool.submitter_email || session?.email || null,
    viaToken,
    provider: "razorpay",
    amountMinor: amountPaise,
    currency: "INR",
  });
  if (reserved.state === "paid") return NextResponse.json({ error: "This listing is already paid." }, { status: 409 });
  if (reserved.state === "busy") return NextResponse.json({ error: "Checkout is already starting. Please wait a moment and try again." }, { status: 409 });
  if (reserved.state === "reuse") {
    return NextResponse.json({ keyId, orderId: reserved.order.provider_order_id, amount: reserved.order.amount_minor, currency: reserved.order.currency });
  }

  try {
    const order = await createRazorpayOrder({
      amountPaise,
      receipt: `dl${reserved.order.id}`,
      notes: {
        directory_listing_order_id: reserved.order.id,
        tool_id: String(tool.id),
        user_id: session?.userId ? String(session.userId) : "guest",
      },
    });
    await attachDirectoryListingProviderOrder(reserved.order.id, order.id);
    return NextResponse.json({ keyId, orderId: order.id, amount: amountPaise, currency: "INR", toolName: tool.name });
  } catch (error) {
    await expireDirectoryListingOrder(reserved.order.id);
    console.error("Razorpay directory listing order failed:", error);
    return NextResponse.json({ error: "We could not reach Razorpay to start checkout. Please try again." }, { status: 502 });
  }
}
