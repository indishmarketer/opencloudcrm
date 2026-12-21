import { z } from "zod";
import { serverAdminRequest } from "@/lib/servers/admin";
import { entitySchemas } from "@/lib/servers/schemas";
import { serverContentSchema, DEFAULT_SERVER_CONTENT } from "@/lib/servers/contentSchema";
import { searchSettingsSchema } from "@/lib/servers/searchSettingsSchema";
import { directoryQuerySchema } from "@/lib/servers/directorySearch";
export async function GET(req: Request) {
  return serverAdminRequest(req, async () => ({
    schemas: Object.fromEntries(Object.entries({ providers: entitySchemas.providers, plans: entitySchemas.plans, search_settings: searchSettingsSchema, search_preview: directoryQuerySchema, finder_content: serverContentSchema }).map(([name, schema]) => [name, z.toJSONSchema(schema, { io: "output", unrepresentable: "any" })])),
    default_content: DEFAULT_SERVER_CONTENT,
    instructions: "Create a provider, then separate plans (e.g. KVM 1 and KVM 2), with content, FAQs and optional content.manual_price. The provider url is the default visitor destination. Each plan has an optional url: use the full affiliate link for that product; null inherits the provider destination. Only the owner can change destinations. reference_url is for research, never visitor redirects. Fetch a logo through fetch_server_provider_logo or upload_media_image, then save its owned URL in logo_url. search_keywords contains alternate plan names. Publication requires a published approved provider. Unknown or stale prices never match a hard budget. content.article_html is sanitized; content.gallery contains image URLs and alt text; content.tags are use cases. content.facts is an array of label/value pairs for additional specifications and dynamic comparison rows; use consistent labels across products. content.manual_price includes amount, currency, period, renewal, upfront, commitment_months, terms, source_url and checked_at. A monthly equivalent must state its full upfront total and commitment. Save full validated records, passing id and current version on updates. Archive with status=archived. Finder content changes do not enable indexing.",
  }));
}
