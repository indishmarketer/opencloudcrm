import { SITE_NAME, SITE_HOSTNAME } from "@/config/brand";
import { SITE_URL } from "@/lib/liveSiteUrl";

export const dynamic = "force-dynamic";

/** Agentic Resource Discovery manifest (https://ard-project.org), served at
 * the well-known path every ARD-aware crawler checks first. Before this
 * route existed, a request here 404'd with the app's HTML error page, which
 * is not valid JSON -- the exact "Unexpected token '<'" failure an ARD
 * validator reports. Generated per-deployment (like llms.txt) rather than a
 * static file, so the one real agentic resource this app exposes -- its own
 * remote MCP server at /api/mcp -- is described with this deployment's own
 * name and URL, not the original maintainer's. */
export async function GET() {
  const base = SITE_URL.replace(/\/$/, "");

  const body = {
    entries: [
      {
        identifier: `urn:air:${SITE_HOSTNAME}:mcp-server`,
        displayName: `${SITE_NAME} MCP Server`,
        type: "application/mcp-server-card+json",
        data: {
          name: SITE_NAME,
          url: `${base}/api/mcp`,
          transport: "streamable-http",
          authentication: "oauth2",
          description: `Remote MCP server exposing ${SITE_NAME}'s pages, blog, courses, forms and workflows as tools. Requires an OAuth token or an API token issued from /console/api-tokens.`,
        },
        representativeQueries: [
          `list pages on ${SITE_NAME}`,
          `create a blog post on ${SITE_NAME}`,
          `update the ${SITE_NAME} homepage`,
        ],
      },
    ],
  };

  return Response.json(body);
}
