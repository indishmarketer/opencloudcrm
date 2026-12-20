import { z } from "zod";
import { serverAdminRequest } from "@/lib/servers/admin";
import { entitySchemas } from "@/lib/servers/schemas";
import { sourceSchema, linkSchema } from "@/lib/servers/importSchemas";
import { serverContentSchema, DEFAULT_SERVER_CONTENT } from "@/lib/servers/contentSchema";
export async function GET(req: Request) {
  return serverAdminRequest(req, async () => ({
    schemas: Object.fromEntries(Object.entries({ ...entitySchemas, pricing_connection: sourceSchema, offer_mapping: linkSchema, finder_content: serverContentSchema }).map(([name, schema]) => [name, z.toJSONSchema(schema, { io: "output", unrepresentable: "any" })])),
    default_content: DEFAULT_SERVER_CONTENT,
    instructions: "Create a provider, then separate plans (e.g. KVM 1 and KVM 2), then regional offers. The provider has one visitor destination: url. reference_url is an optional research URL, never used for visitor redirects. Fetch a logo through fetch_server_provider_logo or upload_media_image, then save its media-library URL in logo_url. search_keywords is an array of alternate plan names. Drafts may have unknown hardware; publication requires approval, complete hardware and a fresh verified price. Save full validated records, passing id and current version on updates. Archive with status=archived. Manual verification pauses automatic pricing. Feed previews never change prices. Secrets are referenced by environment-variable name, never key values. Finder content changes do not enable indexing.",
  }));
}
