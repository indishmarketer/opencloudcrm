import { z } from "zod";

const statuses = z.enum(["draft", "pending", "changes_requested", "approved_unpaid", "published", "rejected"]);
const pricing = z.enum(["free", "freemium", "paid", "free_api", "paid_api"]);
const id = z.number().int().positive();
const fields = {
  name: z.string().trim().min(1).max(200),
  tagline: z.string().max(300).optional(),
  description: z.string().max(10_000).optional().describe("Plain text, with ## headings and - bullets on separate lines."),
  category_id: id.describe("Numeric category ID from list_directory_categories."),
  subcategory: z.string().max(100).optional(),
  pricing_type: pricing,
  website_url: z.url(),
  logo_url: z.union([z.url(), z.literal("")]).optional(),
  screenshots: z.array(z.url()).max(12).optional().describe("Full replacement list of screenshot URLs. Existing hosted URLs are kept and external images are imported. Omit to preserve screenshots."),
  screenshot_alts: z.record(z.string(), z.string().max(200)).optional().describe("Alt text keyed by the screenshot URL supplied in this request or an existing screenshot URL."),
  featured: z.boolean().optional(),
  status: statuses.optional(),
  rating: z.number().min(0).max(5).nullable().optional().describe("Personal star rating from 0 to 5 (e.g. 4.8)."),
  pricing_summary: z.string().max(140).optional().describe("Short pricing label for the hero card (e.g. 'Free tier · Open-source', 'Freemium')."),
  highlights: z.array(z.string().max(200)).max(12).optional().describe("Short checkmark items for 'About & What You Can Do'."),
  who_its_for: z.array(z.string().max(200)).max(12).optional().describe("Positive fit items for 'Who It's For'."),
  limitations: z.array(z.string().max(200)).max(12).optional().describe("Caveat items for 'Limitations'."),
  quick_details: z.array(z.object({ label: z.string().max(80), value: z.string().max(300) })).max(12).optional().describe("Key/value rows for 'Quick Details & Pricing'."),
  verified: z.boolean().optional().describe("Pass true to stamp verified_at as now."),
};
const updateFields = {
  ...fields,
  name: fields.name.optional(),
  category_id: fields.category_id.optional(),
  pricing_type: fields.pricing_type.optional(),
  website_url: fields.website_url.optional(),
};

/**
 * @typedef {"categories" | "list" | "create" | "update" | "delete" | "review" | "edits" | "review_edit" | "check_badge"} DirectoryOperation
 * @param {(operation: DirectoryOperation, args: Record<string, unknown>) => Promise<unknown>} call
 * @returns {{name: string, description: string, inputSchema: Record<string, import("zod").ZodTypeAny>, handler: (args: Record<string, unknown>) => Promise<unknown>}[]}
 */
export function createDirectoryMcpTools(call) {
  return [
    {
      name: "list_directory_categories",
      description: "List directory categories with numeric IDs and slugs for creating or updating listings.",
      inputSchema: {},
      handler: () => call("categories", {}),
    },
    {
      name: "list_directory_listings",
      description: "List directory listings with their admin edit IDs, content, screenshot captions, and review/payment state. Choose pending to get requests waiting for a decision. Requires directory management read access.",
      inputSchema: { status: statuses.optional() },
      handler: (/** @type {Record<string, unknown>} */ args) => call("list", args),
    },
    {
      name: "create_directory_tool",
      description: "Add a listing as an admin, with an optional logo and screenshots. Defaults to draft. Requires directory management write access.",
      inputSchema: fields,
      handler: (/** @type {Record<string, unknown>} */ args) => call("create", args),
    },
    {
      name: "update_directory_tool",
      description: "Edit any directory listing as an admin. Omitted fields are preserved. Use review_directory_tool to publish a submitter's listing and apply the usual payment and notification rules.",
      inputSchema: { id, ...updateFields },
      handler: (/** @type {Record<string, unknown>} */ args) => call("update", args),
    },
    {
      name: "review_directory_tool",
      description: "Approve, request changes, waive fee, cleanup rejected assets, or reject a directory submission. Supports setting personal rating (0-5) when approving.",
      inputSchema: {
        id,
        action: z.enum(["approve", "request_changes", "reject", "send_approval_email", "waive_fee_and_publish", "cleanup_assets"]).describe("waive_fee_and_publish converts an unpaid listing to free and publishes it. cleanup_assets removes R2 images on rejected/pending tools."),
        note: z.string().max(3000).optional(),
        rating: z.number().min(0).max(5).nullable().optional().describe("Admin personal star rating (0 to 5) assigned upon approval."),
        delete_assets: z.boolean().optional().describe("When rejecting, also delete uploaded R2 screenshots."),
      },
      handler: (/** @type {Record<string, unknown>} */ args) => call("review", args),
    },
    {
      name: "list_directory_edit_requests",
      description: "List pending requests to edit existing listings and show current and proposed values. Requires directory management read access.",
      inputSchema: {},
      handler: () => call("edits", {}),
    },
    {
      name: "review_directory_edit_request",
      description: "Approve or reject a pending edit request using its request ID. Approved changes update the listing and notify the submitter.",
      inputSchema: { id, action: z.enum(["approve", "reject"]), note: z.string().max(3000).optional() },
      handler: (/** @type {Record<string, unknown>} */ args) => call("review_edit", args),
    },
    {
      name: "check_directory_badge",
      description: "Verify whether a free-tier tool listing's badge link is present on its badge_page_url or website_url.",
      inputSchema: { id },
      handler: (/** @type {Record<string, unknown>} */ args) => call("check_badge", args),
    },
    {
      name: "delete_directory_tool",
      description: "Permanently delete a directory listing and associated directory images. Requires directory management write access and explicit user confirmation.",
      inputSchema: { id, confirm: z.literal(true) },
      handler: (/** @type {Record<string, unknown>} */ args) => call("delete", args),
    },
  ];
}
