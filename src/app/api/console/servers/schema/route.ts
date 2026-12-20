import { z } from "zod";
import { serverAdminRequest } from "@/lib/servers/admin";
import { entitySchemas } from "@/lib/servers/schemas";
import { sourceSchema, linkSchema } from "@/lib/servers/importSchemas";
import { serverContentSchema, DEFAULT_SERVER_CONTENT } from "@/lib/servers/contentSchema";
import { searchSettingsSchema } from "@/lib/servers/searchSettingsSchema";
import { directoryQuerySchema } from "@/lib/servers/directorySearch";
export async function GET(req: Request) {
  return serverAdminRequest(req, async () => ({
    schemas: Object.fromEntries(Object.entries({ ...entitySchemas, search_settings: searchSettingsSchema, search_preview: directoryQuerySchema, pricing_connection: sourceSchema, offer_mapping: linkSchema, finder_content: serverContentSchema }).map(([name, schema]) => [name, z.toJSONSchema(schema, { io: "output", unrepresentable: "any" })])),
    default_content: DEFAULT_SERVER_CONTENT,
    instructions: "Create a provider, then separate plans (e.g. KVM 1 and KVM 2), with content, images, FAQs and optional content.manual_price. Regional offers are legacy advanced settings. The provider has one visitor destination: url. reference_url is an optional research URL, never used for visitor redirects. Fetch a logo through fetch_server_provider_logo or upload_media_image, then save its media-library URL in logo_url. search_keywords is an array of alternate plan names. Products can be browsable without prices or complete specifications; publication requires a published approved provider. Unknown or stale prices never match a hard budget. content.article_html is sanitized; content.gallery contains image URLs and alt text; content.tags are use cases. content.manual_price includes amount, currency, period, renewal, upfront, commitment_months, terms, source_url and checked_at. Save full validated records, passing id and current version on updates. Archive with status=archived. Manual verification pauses automatic pricing. Feed previews never change prices. Secrets are referenced by environment-variable name, never key values. Finder content changes do not enable indexing.",
  }));
}
