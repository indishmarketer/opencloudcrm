// Tool definitions for the LOCAL (stdio) MCP server -- see stdio.mjs.
// Each tool is a thin wrapper around this same deployment's own
// /api/v1/* HTTP API, authenticated with the caller's own API token
// (issued from /console/api-tokens). There is a parallel, TypeScript
// version of this same set of wrappers in src/lib/mcpTools.ts for the
// REMOTE transport (src/app/api/mcp/route.ts) -- both exist only
// because a plain Node script (no build step) and the Next.js app
// (TypeScript, bundled) can't share one module across that boundary
// cleanly; the actual business logic they both wrap is the one shared
// /api/v1/* API, not duplicated here.
import { z } from "zod";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createDirectoryMcpTools } from "./directory.mjs";
import { createServerMcpTools } from "./servers.mjs";

const MIME_BY_EXTENSION = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

// Mirrors blogSourcesSchema in src/lib/mcpTools.ts: accepts either a real
// array or that same array JSON-encoded as a string, since some MCP
// clients flatten every tool argument to a string before it reaches here.
const blogSourcesSchema = z
  .preprocess((value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }, z.array(z.object({ url: z.string(), label: z.string() })))
  .optional()
  .describe("Cited references shown for E-E-A-T, e.g. official docs or the videos a post draws on. An array of {url, label}, or that same array as a JSON string.");

// Mirrors FORM_ELEMENT_STYLE_SCHEMA in src/lib/mcpTools.ts. Plain Node cannot
// import the TypeScript source; the authoritative element vocabulary is
// served as data by GET /api/v1/forms/element-types (the
// list_form_element_types tool), which both transports call.
const FORM_ELEMENT_STYLE_SCHEMA = z
  .object({
    width: z.string().optional().describe("CSS length: 240px, 50%, 20rem. Bare numbers are read as px."),
    height: z.string().optional().describe("CSS length. On a button this is its real height."),
    paddingX: z.string().optional().describe("Left/right padding."),
    paddingY: z.string().optional().describe("Top/bottom padding."),
    marginTop: z.string().optional().describe("Space above this element."),
    marginBottom: z.string().optional().describe("Space below this element."),
    fontSize: z.string().optional(),
    fontWeight: z.string().optional().describe("300-800."),
    borderWidth: z.string().optional(),
    borderRadius: z.string().optional().describe("e.g. 0px, 12px, 9999px for a pill."),
    backgroundColor: z.string().optional().describe("Any CSS colour."),
    textColor: z.string().optional(),
    borderColor: z.string().optional(),
    textAlign: z.enum(["left", "center", "right"]).optional(),
  })
  .describe(
    "Per-element layout and look. Applies to EVERY element type -- heading, paragraph, any input, button, divider -- not just buttons. Anything left out inherits the form's design tokens.",
  );

const FORM_ELEMENT_SCHEMA = z
  .object({
    id: z.string().optional().describe("Stable id. Generated when omitted."),
    type: z
      .enum([
        "heading",
        "text",
        "text_input",
        "full_name",
        "first_name",
        "last_name",
        "email",
        "phone",
        "textarea",
        "select",
        "radio",
        "multiselect",
        "checkbox",
        "country",
        "address",
        "number",
        "date",
        "hidden",
        "button",
        "divider",
      ])
      .describe("The element kind. This list is the complete set -- nothing else renders."),
    headingText: z.string().optional().describe("heading only."),
    headingLevel: z.enum(["h1", "h2", "h3", "h4"]).optional().describe("heading only."),
    headingAlign: z.enum(["left", "center", "right"]).optional().describe("heading only."),
    textContent: z.string().optional().describe("text (paragraph) only."),
    textMuted: z.boolean().optional().describe("text only: secondary colour."),
    textAlign: z.enum(["left", "center", "right"]).optional().describe("text only."),
    fieldKey: z
      .string()
      .optional()
      .describe("Submission key for field elements. Derived from the label when omitted."),
    fieldLabel: z.string().optional(),
    fieldPlaceholder: z.string().optional(),
    fieldRequired: z.boolean().optional(),
    fieldHidden: z.boolean().optional().describe("Collected silently (e.g. UTM capture) using fieldDefaultValue."),
    fieldDefaultValue: z.string().optional(),
    fieldOptions: z
      .string()
      .optional()
      .describe("Choices for select / radio / multiselect: a JSON array string, or newline- or comma-separated."),
    addToContact: z
      .boolean()
      .optional()
      .describe(
        "Whether this answer is copied onto the contact record. WHERE it lands is not a choice -- it follows from the element type (email->contact email, phone->phone, country->country, address->address, full_name/first_name/last_name->those names, everything else->a named extra contact detail). Defaults to true for those identity types and false for everything else.",
      ),
    contactDetailLabel: z
      .string()
      .optional()
      .describe("Name for the contact detail, for element types that become an extra contact detail."),
    buttonLabel: z.string().optional().describe("button only."),
    buttonAlign: z
      .enum(["full", "left", "center", "right"])
      .optional()
      .describe("button only. An explicit elementStyle.width overrides 'full'."),
    buttonVariant: z.enum(["primary", "outline"]).optional().describe("button only."),
    dividerSpacing: z.enum(["sm", "md", "lg"]).optional().describe("divider only."),
    elementStyle: FORM_ELEMENT_STYLE_SCHEMA.optional(),
  })
  .describe("One element on the form canvas. Order in the array is render order.");

const FORM_DESIGN_SCHEMA = z
  .object({
    buttonColor: z.string().optional(),
    buttonTextColor: z.string().optional(),
    borderColor: z.string().optional(),
    backgroundColor: z.string().optional(),
    textColor: z.string().optional(),
    borderRadius: z.string().optional(),
    fontFamily: z.string().optional(),
    verifyInput: FORM_ELEMENT_STYLE_SCHEMA.optional().describe("Size and look of the 6-digit code box on the verification step."),
    verifyButton: FORM_ELEMENT_STYLE_SCHEMA.optional().describe("Size and look of the confirm button on the verification step."),
  })
  .describe("Form-wide design tokens. Any element's elementStyle overrides these for that element.");

const FORM_FIELD_SCHEMA = z.object({
  key: z.string().optional(),
  label: z.string().describe("Field label (or internal key for hidden fields)"),
  type: z
    .enum(["text", "full_name", "first_name", "last_name", "email", "phone", "textarea", "select", "radio", "multiselect", "checkbox", "country", "address", "number", "date"])
    .default("text"),
  options: z.string().optional().describe("Choices for select/radio/multiselect."),
  required: z.boolean().optional().default(false),
  hidden: z.boolean().optional().default(false).describe("If true, hidden from visitors and submitted with defaultValue"),
  defaultValue: z.string().optional().default("").describe("Value submitted for hidden fields (e.g. UTM parameters)"),
  addToContact: z.boolean().optional(),
  contactDetailLabel: z.string().optional(),
});

/** @param {string} apiBase e.g. https://example.com */
/** @param {string} token the plaintext API token (sent as a Bearer header) */
export function createTools(apiBase, token) {
  async function call(path, init) {
    const res = await fetch(new URL(path, apiBase), {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init?.headers || {}) },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
    return body;
  }

  const directoryTools = createDirectoryMcpTools((operation, { id, ...args }) => {
    const base = "/api/v1/directory/manage";
    const body = JSON.stringify(args);
    switch (operation) {
      case "categories": return call(`${base}/categories`);
      case "create_category": return call(`${base}/categories`, { method: "POST", body });
      case "update_category": return call(`${base}/categories/${id}`, { method: "PATCH", body });
      case "delete_category": return call(`${base}/categories/${id}`, { method: "DELETE" });
      case "fetch_logo": return call(`${base}/fetch-logo`, { method: "POST", body });
      case "list": return call(`${base}/tools${args.status ? `?status=${encodeURIComponent(args.status)}` : ""}`);
      case "create": return call(`${base}/tools`, { method: "POST", body });
      case "update": return call(`${base}/tools/${id}`, { method: "PATCH", body });
      case "review": return call(`${base}/tools/${id}/review`, { method: "POST", body });
      case "check_badge": return call(`${base}/tools/${id}/check-backlink`, { method: "POST" });
      case "edits": return call(`${base}/edits`);
      case "review_edit": return call(`${base}/edits/${id}`, { method: "POST", body });
      case "questions": return call(`${base}/questions`);
      case "answer_question": return call(`${base}/questions/${id}`, { method: "PATCH", body });
      case "delete_question": return call(`${base}/questions/${id}`, { method: "DELETE" });
      case "delete": return call(`${base}/tools/${id}?confirm=${args.confirm}`, { method: "DELETE" });
    }
  });

  const pageFields = {
    title: z.string().optional(),
    path: z.string().optional(),
    blocks: z.array(z.object({ type: z.string(), props: z.record(z.string(), z.unknown()).optional() }).passthrough()).optional(),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    ogImage: z.string().optional(),
    noindex: z.boolean().optional(),
  };

  return [
    ...createServerMcpTools((operation, args) => {
      const root = "/api/v1/servers";
      switch (operation) {
        case "search_settings": return call(`${root}/search-settings`);
        case "save_search_settings": return call(`${root}/search-settings`, {method:"PUT",body:JSON.stringify(args)});
        case "search_preview": return call(`${root}/search-preview`, {method:"POST",body:JSON.stringify(args)});
        case "fetch_logo": return call(`${root}/logo`, { method: "POST", body: JSON.stringify(args) });
        case "schema": return call(`${root}/schema`);
        case "catalog": return call(root);
        case "content": return call(`${root}/content`);
        case "save_content": return call(`${root}/content`, { method: "PUT", body: JSON.stringify(args) });
        case "history": return call(`${root}/${args.entity}/${args.id}`);
        case "save": return args.id ? call(`${root}/${args.entity}/${args.id}`, { method: "PUT", body: JSON.stringify({ ...args.data, version: args.version }) }) : call(`${root}/${args.entity}`, { method: "POST", body: JSON.stringify(args.data) });
        default: throw new Error("Unknown server operation.");
      }
    }),
    {
      name: "list_courses",
      description: "List courses stored in this deployment's database, including draft/published status and curriculum counts. Course records and curriculum are runtime data; they are not source-code or GitHub seed content.",
      inputSchema: {},
      handler: async () => call("/api/v1/courses"),
    },
    {
      name: "create_course",
      description: "Create a draft course record in the deployment database. It appears in the Console Course Studio immediately. Add its curriculum in the dashboard; it is not committed to GitHub.",
      inputSchema: { title: z.string(), slug: z.string() },
      handler: async (args) => call("/api/v1/courses", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "get_course",
      description: "Get a course's saved settings and curriculum (modules, lessons and resources) from the deployment database.",
      inputSchema: { id: z.number().int().positive() },
      handler: async ({ id }) => call(`/api/v1/courses/${id}`),
    },
    {
      name: "update_course",
      description: "Update a course's database-backed settings. Set published=true only after curriculum, cover image and pricing satisfy publication readiness. Course changes do not require a GitHub content commit.",
      inputSchema: {
        id: z.number().int().positive(),
        title: z.string().optional(),
        slug: z.string().optional(),
        subtitle: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        cover_image_url: z.string().nullable().optional(),
        price: z.number().int().nullable().optional(),
        price_currency: z.enum(["INR", "USD"]).optional(),
        published: z.boolean().optional(),
      },
      handler: async ({ id, ...updates }) => call(`/api/v1/courses/${id}`, { method: "PATCH", body: JSON.stringify(updates) }),
    },
    {
      name: "list_workflows",
      description: "List visual automation workflows, their triggers, status and available event triggers.",
      inputSchema: {},
      handler: async () => call("/api/v1/workflows"),
    },
    {
      name: "get_workflow_capabilities",
      description: "Discover current workflow triggers, action node kinds, graph/email configuration, sender addresses, visual email blocks, and the shared email attribute tokens. Call before building a workflow; newly added triggers and attributes appear here automatically.",
      inputSchema: {},
      handler: async () => call("/api/v1/workflows/capabilities"),
    },
    {
      name: "create_workflow",
      description: "Create a database-backed workflow that starts from a supported site event or an incoming webhook. The response includes a one-time webhook URL when triggerType is webhook. Add nodes and edges with update_workflow, then activate it.",
      inputSchema: { name: z.string().optional(), description: z.string().optional(), triggerType: z.enum(["event", "webhook"]).optional(), triggerKey: z.string().optional() },
      handler: async (args) => call("/api/v1/workflows", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "get_workflow",
      description: "Read a visual workflow graph and its latest execution history.",
      inputSchema: { id: z.number().int().positive() },
      handler: async ({ id }) => call(`/api/v1/workflows/${id}`),
    },
    {
      name: "update_workflow",
      description: "Save workflow metadata, graph, or status. Call get_workflow_capabilities for current triggers, node kinds, attributes, senders, and graph example. Email config supports custom subject/body HTML/from/to/messageType or contentMode template with templateKind and templateKey. For condition branches connect sourceHandle true and false. Save draft and activate only after all required settings are complete.",
      inputSchema: { id: z.number().int().positive(), name: z.string().optional(), description: z.string().optional(), triggerType: z.enum(["event", "webhook"]).optional(), triggerKey: z.string().optional(), graph: z.unknown().optional(), status: z.enum(["draft", "active", "paused"]).optional() },
      handler: async ({ id, ...updates }) => call(`/api/v1/workflows/${id}`, { method: "PATCH", body: JSON.stringify(updates) }),
    },
    {
      name: "rotate_workflow_webhook",
      description: "Rotate an incoming webhook workflow URL. The returned URL is shown once; the old URL stops working immediately.",
      inputSchema: { id: z.number().int().positive() },
      handler: async ({ id }) => call(`/api/v1/workflows/${id}/rotate-webhook`, { method: "POST" }),
    },
    {
      name: "test_workflow",
      description: "Execute a workflow graph immediately from its trigger, skipping Wait nodes. This sends real email and WhatsApp messages to the supplied testEmail and testPhone, and calls configured webhook destinations. Course access and contact-changing actions are skipped to protect real records. Use only recipients and endpoints you control. Omit graph to test the saved graph.",
      inputSchema: { id: z.number().int().positive(), graph: z.unknown().optional(), triggerKey: z.string().optional(), testEmail: z.string().optional(), testPhone: z.string().optional() },
      handler: async ({ id, ...input }) => call(`/api/v1/workflows/${id}/test`, { method: "POST", body: JSON.stringify(input) }),
    },
    {
      name: "delete_workflow",
      description: "Delete a visual workflow and its run history.",
      inputSchema: { id: z.number().int().positive() },
      handler: async ({ id }) => call(`/api/v1/workflows/${id}`, { method: "DELETE" }),
    },
    {
      name: "list_pages",
      description: "List every page on the site (homepage, custom pages, built-in pages) with status.",
      inputSchema: {},
      handler: async () => call("/api/v1/pages"),
    },
    {
      name: "list_page_block_types",
      description:
        "The page builder's ready-made section library: every block type, its fields, size limits and an example. These are a convenience, NOT the site's design system and NOT a limit on what a page can look like -- stacking hero + cards + faq reproduces the look of the existing pages. For a design of your own, use the \"custom\" block (your own HTML + a real scoped stylesheet, optionally full-bleed) and call get_design_system first.",
      inputSchema: {},
      handler: async () => call("/api/v1/pages/block-types"),
    },
    {
      name: "get_page",
      description: "Get one page by id, with its sections (blocks).",
      inputSchema: { id: z.number().int() },
      handler: async ({ id }) => call(`/api/v1/pages/${id}`),
    },
    {
      name: "create_page",
      description:
        "Create a new page. Draft unless status is 'published'. You have full design freedom: for a bespoke page, build it out of \"custom\" blocks carrying your own HTML and CSS rather than filling in the stock hero/cards/faq sections, which will look like the rest of the site. Call get_design_system for the palette, fonts and constraints before you start.",
      inputSchema: { ...pageFields, title: z.string(), path: z.string(), status: z.enum(["draft", "published"]).default("draft") },
      handler: async (args) => call("/api/v1/pages", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "update_page",
      description:
        "Save changes to a page's working copy; pass publish: true to publish in the same call. Read the page back with get_page afterwards to see the normalized result, since over-long field values are truncated rather than rejected.",
      inputSchema: { id: z.number().int(), ...pageFields, publish: z.boolean().optional() },
      handler: async ({ id, ...rest }) => call(`/api/v1/pages/${id}`, { method: "PATCH", body: JSON.stringify(rest) }),
    },
    {
      name: "publish_page",
      description: "Make a page's working copy live.",
      inputSchema: { id: z.number().int() },
      handler: async ({ id }) => call(`/api/v1/pages/${id}/publish`, { method: "POST" }),
    },
    {
      name: "unpublish_page",
      description: "Take a custom page offline without deleting it.",
      inputSchema: { id: z.number().int() },
      handler: async ({ id }) => call(`/api/v1/pages/${id}/unpublish`, { method: "POST" }),
    },
    {
      name: "delete_page",
      description: "Delete a custom page (resets a built-in page to its defaults).",
      inputSchema: { id: z.number().int() },
      handler: async ({ id }) => call(`/api/v1/pages/${id}`, { method: "DELETE" }),
    },
    {
      name: "get_editable_page",
      description: "Get (creating on first use) the editable record for a built-in page by path, a course's standalone optional sales page by kind=course + refId, or a tool's extra sections by kind=tool + refId.",
      inputSchema: { path: z.string().optional(), kind: z.enum(["course", "tool"]).optional(), refId: z.union([z.string(), z.number()]).optional() },
      handler: async (args) => call("/api/v1/pages/edit-target", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "get_course_sales_page",
      description: "Get (creating a draft on first use) the independent optional sales page for a course. The ordinary course page stays at /courses/{slug}; a published sales page lives at /courses/{slug}/sales and replaces nothing on the ordinary page. Use the page builder blocks as for any site page. For CTA buttons, link to /courses/{slug}/enroll: free courses grant access and send a new account back to the course; paid-only courses continue to checkout. Course content and page blocks are stored in the deployment database, not in Git files.",
      inputSchema: { courseId: z.number().int().positive() },
      handler: async ({ courseId }) => call("/api/v1/pages/edit-target", { method: "POST", body: JSON.stringify({ kind: "course", refId: courseId }) }),
    },
    {
      name: "save_course_sales_page",
      description: "Save the working copy of a course's standalone sales page with the same blocks and metadata as the Pages editor. Set publish=true to publish it at /courses/{slug}/sales. Include a CTA button linked to /courses/{slug}/enroll so free-course visitors get access after signup and paid-only visitors continue to checkout.",
      inputSchema: {
        courseId: z.number().int().positive(),
        title: z.string().optional(),
        blocks: z.array(z.object({ type: z.string(), props: z.record(z.string(), z.unknown()).optional() }).passthrough()).optional(),
        metaTitle: z.string().optional(),
        metaDescription: z.string().optional(),
        ogImage: z.string().optional(),
        noindex: z.boolean().optional(),
        publish: z.boolean().optional(),
      },
      handler: async ({ courseId, ...updates }) => {
        const target = await call("/api/v1/pages/edit-target", { method: "POST", body: JSON.stringify({ kind: "course", refId: courseId }) });
        return call(`/api/v1/pages/${target.page.id}`, { method: "PATCH", body: JSON.stringify(updates) });
      },
    },
    {
      name: "publish_course_sales_page",
      description: "Publish a course's saved sales page. It becomes available at /courses/{slug}/sales; the normal course page remains at /courses/{slug}.",
      inputSchema: { courseId: z.number().int().positive() },
      handler: async ({ courseId }) => {
        const target = await call("/api/v1/pages/edit-target", { method: "POST", body: JSON.stringify({ kind: "course", refId: courseId }) });
        return call(`/api/v1/pages/${target.page.id}/publish`, { method: "POST" });
      },
    },
    {
      name: "unpublish_course_sales_page",
      description: "Take the optional sales page offline while leaving the ordinary course page and course enrollments intact.",
      inputSchema: { courseId: z.number().int().positive() },
      handler: async ({ courseId }) => {
        const target = await call("/api/v1/pages/edit-target", { method: "POST", body: JSON.stringify({ kind: "course", refId: courseId }) });
        return call(`/api/v1/pages/${target.page.id}/unpublish`, { method: "POST" });
      },
    },
    {
      name: "list_media_images",
      description: "Browse the Media Library: folders and image URLs under an optional folder prefix, to reuse an already-uploaded image instead of uploading it again.",
      inputSchema: {
        folder: z.string().optional().describe('Only list items under this folder, e.g. "page-images". Omit to list the top level.'),
        recursive: z.boolean().optional().describe("List every image under the folder at once instead of one folder level at a time."),
      },
      handler: async ({ folder, recursive }) => {
        const params = new URLSearchParams();
        if (folder) params.set("prefix", folder);
        if (recursive) params.set("recursive", "1");
        return call(`/api/v1/media?${params}`);
      },
    },
    {
      name: "upload_media_image",
      description:
        "Put an image into the Media Library and get back its public URL, for a page block's image field, ogImage, a blog post's feature image, and so on. 5MB max, re-encoded to WebP and capped at 1600px wide. Pass exactly ONE of: filePath -- a file on this machine, read and uploaded by this server process. sourceUrl -- a public http(s) URL this server downloads itself, right for an image that is already online. svg -- SVG markup this server rasterizes for you, which is how you upload an image you draw rather than one you photograph: charts, diagrams, framed layouts, title cards, logo lockups. SVG is text, so this works from any client, needs no image-generation provider, and costs nothing. dataBase64 -- the bytes inline, workable ONLY for a tiny image: the whole image has to be written out as base64 inside this tool call, and base64 of even a 300KB image is ~400,000 characters, past what a tool call carries and past what you can emit, which surfaces as a size error that shrinking the image never fixes. To create a photographic or illustrative image from a description, use generate_media_image instead -- it generates on the server, so nothing has to travel through this conversation.",
      inputSchema: {
        filePath: z
          .string()
          .optional()
          .describe("PREFERRED when the image is on this machine (e.g. one just generated locally): its path. Read and uploaded by this server process, so the bytes never pass through the conversation."),
        sourceUrl: z
          .string()
          .optional()
          .describe("PREFERRED when the image is already online: a public http(s) URL, which the site downloads itself. E.g. the URL an image-generation API just returned."),
        svg: z.string().optional().describe("SVG markup, which this server rasterizes to a real image for you. The way to upload an image you construct rather than one you already have. Only self-contained markup: shapes, paths, text, gradients and filters, plus inline data:image/ URIs and #fragment references. Anything fetched over the network, plus <script> and <foreignObject>, is rejected."),
        width: z.number().int().optional().describe("With svg only: render width in pixels (16-4096). Omit to use the SVG's own size."),
        height: z.number().int().optional().describe("With svg only: render height in pixels (16-4096)."),
        dataBase64: z
          .string()
          .optional()
          .describe("Only for a tiny image: its raw bytes, base64-encoded (a data: URI also works)."),
        contentType: z.string().optional().describe("e.g. image/png. Optional -- inferred from filePath's extension, the download's own Content-Type, or a data: URI that carries it."),
        filename: z.string().optional(),
        alt: z.string().optional(),
        title: z.string().optional(),
        folder: z.string().optional().describe('Which Media Library folder to upload into, e.g. "page-images". Defaults to "uploads".'),
      },
      // filePath is handled here rather than server-side for the obvious
      // reason: this process runs on the user's machine and the deployed
      // site does not, so a local path only means anything on this side.
      // Reading it here and posting the bytes over HTTPS is also what keeps
      // a locally generated image out of the model's own output budget --
      // see the description.
      handler: async ({ filePath, ...rest }) => {
        if (!filePath) return call("/api/v1/media", { method: "POST", body: JSON.stringify(rest) });
        if (rest.sourceUrl || rest.dataBase64 || rest.svg) throw new Error("Pass exactly one of filePath, sourceUrl, svg or dataBase64.");
        const bytes = await readFile(filePath).catch((error) => {
          throw new Error(`Could not read ${filePath}: ${error.code === "ENOENT" ? "no such file." : error.message}`);
        });
        const extension = path.extname(filePath).toLowerCase();
        const contentType = rest.contentType || MIME_BY_EXTENSION[extension];
        if (!contentType) {
          throw new Error(`Can't tell the image type from "${extension || filePath}". Pass contentType (one of ${[...new Set(Object.values(MIME_BY_EXTENSION))].join(", ")}).`);
        }
        return call("/api/v1/media", {
          method: "POST",
          body: JSON.stringify({ ...rest, contentType, filename: rest.filename || path.basename(filePath), dataBase64: bytes.toString("base64") }),
        });
      },
    },
    {
      name: "delete_media_image",
      description: "Permanently delete one image from the Media Library by its public URL (as returned by list_media_images, upload_media_image or generate_media_image). Use this to clear an upload that was never referenced on any page or blog post -- update_blog_post and update_page only clean up images they previously referenced, so a one-off upload that was abandoned before being attached to anything has to be removed this way.",
      inputSchema: {
        url: z.string().describe("The image's public URL, exactly as list_media_images/upload_media_image/generate_media_image returned it."),
      },
      handler: async ({ url }) => call(`/api/v1/media?${new URLSearchParams({ url })}`, { method: "DELETE" }),
    },
    {
      name: "generate_media_image",
      description: "Generate an image from a text description and put it straight into the Media Library, returning its public URL to use in a page block, ogImage or feature image. USE THIS for any photographic or illustrative image. Generation happens on the server with this deployment's own provider key, so the only thing that travels is your prompt -- which is what makes it work at all from a hosted chat client, where an image your own built-in image tool produced has no public URL to hand over and its bytes are far too large to write into a tool call. For an image you would rather construct exactly (a chart, a diagram, a title card), write SVG and pass it to upload_media_image's svg parameter instead -- no provider needed and no cost. Call this with no prompt, or read GET /api/v1/media/generate, to see which providers this deployment has keys for.",
      inputSchema: {
        prompt: z.string().optional().describe("What the image should show. Be specific about subject, composition and style -- and keep it on-brand: call get_design_system first. Omit to list which providers this deployment has keys for."),
        width: z.number().int().optional().describe("Pixels, 16-4096. Default 1024. Match the shape the design needs."),
        height: z.number().int().optional().describe("Pixels, 16-4096. Default 1024."),
        quality: z.enum(["low", "medium", "high"]).optional(),
        transparent: z.boolean().optional(),
        provider: z.enum(["pollinations", "openai", "gemini"]).optional().describe("Omit to use this deployment's configured default."),
        model: z.string().optional(),
        folder: z.string().optional().describe('Media Library folder. Defaults to "page-images".'),
        alt: z.string().optional(),
        title: z.string().optional(),
      },
      handler: async (args) =>
        args.prompt
          ? call("/api/v1/media/generate", { method: "POST", body: JSON.stringify(args) })
          : call("/api/v1/media/generate"),
    },
    {
      name: "get_navigation",
      description: "Get the header menu, footer and social links.",
      inputSchema: {},
      handler: async () => call("/api/v1/site/navigation"),
    },
    {
      name: "update_navigation",
      description: "Replace the header menu, footer and social links (send the whole object).",
      inputSchema: {
        header: z.object({ items: z.array(z.record(z.string(), z.unknown())), ctaLabel: z.string(), ctaHref: z.string() }),
        footer: z.object({ tagline: z.string(), columns: z.array(z.record(z.string(), z.unknown())) }),
        socials: z.record(z.string(), z.string()).optional(),
      },
      handler: async (args) => call("/api/v1/site/navigation", { method: "PUT", body: JSON.stringify(args) }),
    },
    {
      name: "get_design_system",
      description:
        "This site's design system, for building a page section by hand: the brand palette with its CSS variables, the display/body fonts, the real layout measurements the stock sections use, and the platform constraints that otherwise fail silently -- above all that the site's Tailwind utility classes do NOT work inside a custom block's HTML (write real CSS in its css field instead), plus which image/script/frame hosts the Content-Security-Policy allows. Also returns the owner's own brand direction. Read this before designing any page.",
      inputSchema: {},
      handler: async () => call("/api/v1/site/design"),
    },
    {
      name: "update_design_notes",
      description:
        "Set the owner's brand direction: free text every later page build should follow (e.g. \"black and white only, red reserved for warnings\", \"no rounded corners\"). Returned as brandNotes by get_design_system. Replaces whatever was there, so read it first.",
      inputSchema: { notes: z.string().describe("The brand direction, in plain prose. Up to 4000 characters.") },
      handler: async ({ notes }) => call("/api/v1/site/design", { method: "PUT", body: JSON.stringify({ notes }) }),
    },
    {
      name: "get_business_details",
      description: "Get the business details shown in the footer, contact sections and legal pages.",
      inputSchema: {},
      handler: async () => call("/api/v1/site/business"),
    },
    {
      name: "update_business_details",
      description: "Replace the business details (send the whole profile).",
      inputSchema: { profile: z.record(z.string(), z.unknown()) },
      handler: async ({ profile }) => call("/api/v1/site/business", { method: "PUT", body: JSON.stringify(profile) }),
    },
    {
      name: "list_blog_posts",
      description: "List every blog post on this site, drafts included.",
      inputSchema: {},
      handler: async () => call("/api/v1/blog"),
    },
    {
      name: "get_blog_post",
      description: "Get one blog post's full content and metadata by slug.",
      inputSchema: { slug: z.string() },
      handler: async ({ slug }) => call(`/api/v1/blog/${encodeURIComponent(slug)}`),
    },
    {
      name: "create_blog_post",
      description: "Create a new blog post (as a draft unless status is 'published').",
      inputSchema: {
        slug: z.string(),
        title: z.string(),
        html: z.string(),
        category: z.string(),
        status: z.enum(["draft", "published"]).default("draft"),
        excerpt: z.string().optional(),
        feature_image: z.string().optional(),
        feature_image_alt: z.string().optional(),
        meta_title: z.string().optional().describe("SEO <title>/meta title. Falls back to the post title if omitted."),
        meta_description: z.string().optional().describe("SEO meta description. Falls back to the excerpt if omitted."),
        og_image: z.string().optional().describe("Social share image. Falls back to feature_image if omitted."),
        sources: blogSourcesSchema,
      },
      handler: async (args) => call("/api/v1/blog", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "update_blog_post",
      description: "Update an existing blog post by slug (partial fields are still required to resend title/html/category -- see get_blog_post first).",
      inputSchema: {
        slug: z.string(),
        title: z.string(),
        html: z.string(),
        category: z.string(),
        status: z.enum(["draft", "published"]),
        excerpt: z.string().optional(),
        feature_image: z.string().optional(),
        feature_image_alt: z.string().optional(),
        meta_title: z.string().optional().describe("SEO <title>/meta title. Falls back to the post title if omitted."),
        meta_description: z.string().optional().describe("SEO meta description. Falls back to the excerpt if omitted."),
        og_image: z.string().optional().describe("Social share image. Falls back to feature_image if omitted."),
        sources: blogSourcesSchema,
      },
      handler: async ({ slug, ...rest }) =>
        call(`/api/v1/blog/${encodeURIComponent(slug)}`, { method: "PATCH", body: JSON.stringify({ slug, ...rest }) }),
    },
    {
      name: "list_cta_blocks",
      description: "List reusable blog CTA blocks: dual-button call-to-action cards editable as structured fields, embedded in a post's html via '<div data-cta-block=\"ID\"></div>'. Edit a block visually in the console or here and every post referencing it updates at once.",
      inputSchema: {},
      handler: async () => call("/api/v1/cta-blocks"),
    },
    {
      name: "get_cta_block",
      description: "Get one blog CTA block's fields by id, including the exact '<div data-cta-block=\"ID\"></div>' placeholder to paste into a post's html.",
      inputSchema: { id: z.string() },
      handler: async ({ id }) => call(`/api/v1/cta-blocks/${encodeURIComponent(id)}`),
    },
    {
      name: "create_cta_block",
      description: "Create a reusable blog CTA block (heading, accent phrase, subheading, 1-2 buttons, disclosure text). Returns its id -- embed it in a post's html as '<div data-cta-block=\"ID\"></div>'.",
      inputSchema: {
        name: z.string().describe("Internal label for this block, not shown to visitors."),
        headingPlain: z.string().optional().describe("Heading text before the accent phrase, e.g. \"Want to run this on\"."),
        headingAccent: z.string().optional().describe("The highlighted phrase at the end of the heading, shown in purple with an orange underline, e.g. \"your own VPS?\"."),
        subheading: z.string().optional(),
        disclosure: z.string().optional().describe("Small italic-style note under the buttons, e.g. a referral-link disclosure."),
        buttons: z.array(z.object({
          label: z.string(),
          href: z.string(),
          iconUrl: z.string().optional(),
          style: z.enum(["gradient", "outline"]).optional().describe("gradient: filled gradient pill (default). outline: white pill with a colored border."),
          colorFrom: z.string().optional().describe("Gradient start color (gradient style only), e.g. #7c3aed."),
          colorTo: z.string().optional().describe("Gradient end color (gradient style only), e.g. #4c1d95."),
          borderColor: z.string().optional().describe("Border color (outline style only), e.g. #2563eb."),
          textColor: z.string().optional().describe("Text color (outline style only), e.g. #1b1a17."),
        })).max(4).optional().describe("1-2 buttons is typical. Both render as identically-sized pills regardless of label length."),
      },
      handler: async (args) => call("/api/v1/cta-blocks", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "update_cta_block",
      description: "Update a blog CTA block's fields by id (get_cta_block first; omitted fields keep their current value).",
      inputSchema: {
        id: z.string(),
        name: z.string().optional(),
        headingPlain: z.string().optional(),
        headingAccent: z.string().optional(),
        subheading: z.string().optional(),
        disclosure: z.string().optional(),
        buttons: z.array(z.object({
          label: z.string(),
          href: z.string(),
          iconUrl: z.string().optional(),
          style: z.enum(["gradient", "outline"]).optional(),
          colorFrom: z.string().optional(),
          colorTo: z.string().optional(),
          borderColor: z.string().optional(),
          textColor: z.string().optional(),
        })).max(4).optional(),
      },
      handler: async ({ id, ...rest }) =>
        call(`/api/v1/cta-blocks/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(rest) }),
    },
    {
      name: "delete_cta_block",
      description: "Permanently delete a blog CTA block by id. Any post still embedding its placeholder will simply show nothing there -- update those posts to remove the placeholder too.",
      inputSchema: { id: z.string() },
      handler: async ({ id }) => call(`/api/v1/cta-blocks/${encodeURIComponent(id)}`, { method: "DELETE" }),
    },
    {
      name: "list_links",
      description: "List short links (the link shortener). Each is a slug at the site root (e.g. /higgsfield) that 302-redirects to an external destination -- affiliate links especially -- with click counts (total and last 28 days) and manual conversion counts. Use get_link for the per-link country/source breakdown.",
      inputSchema: {},
      handler: async () => call("/api/v1/links"),
    },
    {
      name: "get_link",
      description: "Get one short link by id, with its full 28-day analytics: total and 28-day clicks, breakdown by country and by source/platform, clicks per day, and the manual conversion log.",
      inputSchema: { id: z.union([z.string(), z.number()]) },
      handler: async ({ id }) => call(`/api/v1/links/${encodeURIComponent(id)}`),
    },
    {
      name: "create_link",
      description: "Create a short link. The slug becomes a clean public URL at the site root (https://<site>/<slug>) that 302-redirects to destination_url with the full referral query string preserved, so affiliate tracking stays intact. Slugs are lowercase [a-z0-9-], single segment; reserved routes and existing page paths are rejected. Returns short_url.",
      inputSchema: {
        slug: z.string().describe("The part after the slash, e.g. \"higgsfield\". Lowercase letters, numbers and hyphens only."),
        destination_url: z.string().describe("The full destination/affiliate URL to redirect to, including any ?ref=... query string."),
        label: z.string().optional().describe("Internal label/note, not shown to visitors."),
        active: z.boolean().optional().describe("Whether the link redirects. Defaults to true."),
      },
      handler: async (args) => call("/api/v1/links", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "update_link",
      description: "Update a short link by id (get_link first; omitted fields keep their current value). Set active:false to pause a link without deleting its click history.",
      inputSchema: {
        id: z.union([z.string(), z.number()]),
        slug: z.string().optional(),
        destination_url: z.string().optional(),
        label: z.string().optional(),
        active: z.boolean().optional(),
      },
      handler: async ({ id, ...rest }) =>
        call(`/api/v1/links/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(rest) }),
    },
    {
      name: "delete_link",
      description: "Permanently delete a short link by id, along with its click and conversion history. The slug stops redirecting and becomes available again.",
      inputSchema: { id: z.union([z.string(), z.number()]) },
      handler: async ({ id }) => call(`/api/v1/links/${encodeURIComponent(id)}`, { method: "DELETE" }),
    },
    {
      name: "list_email_templates",
      description: "List every transactional email template this deployment sends (welcome emails, receipts, reminders...).",
      inputSchema: {},
      handler: async () => call("/api/v1/email"),
    },
    {
      name: "list_email_attributes",
      description: "List the same grouped personalization tokens and visual block definitions used by the email composer. Event data tokens require a matching workflow event payload.",
      inputSchema: {},
      handler: async () => call("/api/v1/email/attributes"),
    },
    {
      name: "get_email_template",
      description: "Get one email template's full subject/body and which {{vars}} it supports, by key.",
      inputSchema: { key: z.string() },
      handler: async ({ key }) => call(`/api/v1/email/${encodeURIComponent(key)}`),
    },
    {
      name: "update_email_template",
      description: "Edit an existing email template's subject, body, sender or open-tracking. There is no create or delete: every key is sent by one specific trigger elsewhere in the app.",
      inputSchema: {
        key: z.string(),
        subject: z.string(),
        bodyHtml: z.string(),
        fromEmail: z.string().optional(),
        trackOpens: z.boolean().optional(),
      },
      handler: async ({ key, ...rest }) => call(`/api/v1/email/${encodeURIComponent(key)}`, { method: "PATCH", body: JSON.stringify(rest) }),
    },
    {
      name: "list_content_templates",
      description: "List the reusable Email Library content templates -- one-off content picked from a campaign, an automation step, or when emailing a contact directly. Distinct from the fixed-trigger transactional templates in list_email_templates.",
      inputSchema: {},
      handler: async () => call("/api/v1/email/content-templates"),
    },
    {
      name: "create_content_template",
      description: "Create a reusable Email Library template in the marketing or transactional category. Supply HTML body or visual blocks; blocks render into HTML on save. Get current blocks and attributes from list_email_attributes.",
      inputSchema: {
        name: z.string(),
        subject: z.string(),
        bodyHtml: z.string(),
        category: z.enum(["marketing", "transactional"]).optional(),
        blocks: z.array(z.unknown()).nullable().optional(),
      },
      handler: async (args) => call("/api/v1/email/content-templates", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "get_content_template",
      description: "Get one Email Library content template by id.",
      inputSchema: { id: z.number() },
      handler: async ({ id }) => call(`/api/v1/email/content-templates/${encodeURIComponent(id)}`),
    },
    {
      name: "update_content_template",
      description: "Edit a reusable Email Library template. Pass blocks to save its visual layout, or null to replace it with bodyHtml in Classic/HTML mode.",
      inputSchema: {
        id: z.number(),
        name: z.string(),
        subject: z.string(),
        bodyHtml: z.string(),
        category: z.enum(["marketing", "transactional"]).optional(),
        blocks: z.array(z.unknown()).nullable().optional(),
      },
      handler: async ({ id, ...rest }) =>
        call(`/api/v1/email/content-templates/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(rest) }),
    },
    {
      name: "delete_content_template",
      description: "Delete an Email Library content template by id.",
      inputSchema: { id: z.number() },
      handler: async ({ id }) => call(`/api/v1/email/content-templates/${encodeURIComponent(id)}`, { method: "DELETE" }),
    },
    {
      name: "list_directory_tools",
      description: "List every tool in the tools directory, any status.",
      inputSchema: {},
      handler: async () => call("/api/v1/directory/tools"),
    },
    {
      name: "submit_directory_tool",
      description: "Submit a new tool to the directory. Lands as 'pending' until approved in the console.",
      inputSchema: {
        name: z.string(),
        category: z.string(),
        website_url: z.string(),
        pricing_type: z.enum(["free", "freemium", "paid", "free_api", "paid_api"]),
        tagline: z.string().optional(),
        description: z.string().optional(),
      },
      handler: async (args) => call("/api/v1/directory/tools", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "update_own_directory_submission",
      description: "Update a pending listing submitted by this same token. Use update_directory_tool for admin edits to a listing made by someone else.",
      inputSchema: {
        slug: z.string(),
        tagline: z.string().optional(),
        description: z.string().optional(),
        logo_url: z.url().optional(),
        auto_logo: z.boolean().optional(),
        screenshots: z.array(z.url()).max(6).optional(),
        pricing_type: z.enum(["free", "freemium", "paid", "free_api", "paid_api"]).optional(),
      },
      handler: async ({ slug, ...args }) => call(`/api/v1/directory/tools/${encodeURIComponent(slug)}`, { method: "PATCH", body: JSON.stringify(args) }),
    },
    ...directoryTools,
    {
      name: "list_form_element_types",
      description: "The complete form-authoring vocabulary: every element type that renders, every property each one takes, every per-element style key (width, height, padding, spacing, typography, border, colours -- available on ALL element types, not just buttons), and the contact-mapping options that decide which answers become data on the contact record. Read this before building or restyling a form with create_form / update_form; anything outside this vocabulary is dropped on save.",
      inputSchema: {},
      handler: async () => call("/api/v1/forms/element-types"),
    },
    {
      name: "list_forms",
      description: "List all forms with their elements, fields, design tokens and submission counts. Forms can be standalone (/f/<slug>), embedded on pages, or opened as popups.",
      inputSchema: {},
      handler: async () => call("/api/v1/forms"),
    },
    {
      name: "get_form",
      description: "Get one form by ID or slug: its canvas elements with per-element styles, derived fields, design tokens, contact mappings, email verification setting and submission count.",
      inputSchema: { id: z.union([z.number().int().positive(), z.string()]).describe("Form ID or slug") },
      handler: async ({ id }) => call(`/api/v1/forms/${encodeURIComponent(id)}`),
    },
    {
      name: "create_form",
      description: "Create a reusable form. Build it from `elements`, which is the real canvas: ordered headings, paragraphs, inputs, buttons and dividers, each freely styled through elementStyle (width, height, padding, spacing, typography, border, colours). Call list_form_element_types first for the full vocabulary. Can also start completely blank with just a name. `fields` is a simpler alternative to `elements` for a plain stack of inputs; pass one or the other, not both.",
      inputSchema: {
        name: z.string().describe("Internal name for the form"),
        slug: z.string().optional().describe("Optional URL-safe slug for standalone sharing at /f/<slug>"),
        heading: z.string().optional().describe("Heading shown above the form (ignored when elements include a heading)"),
        introText: z.string().optional().describe("Introductory text shown below the heading"),
        source: z.string().optional().describe("Contact source label shown on every contact who submits this form"),
        fields: z.array(FORM_FIELD_SCHEMA).optional().default([]),
        submitLabel: z.string().optional().describe("Button text (default: 'Submit')"),
        successHeading: z.string().optional().describe("Thank-you heading"),
        successText: z.string().optional().describe("Thank-you message"),
        successImage: z.string().optional().describe("Image URL shown in the thank-you popup"),
        notifyEmail: z.string().optional().describe("Email address to notify on submission"),
        verifyEmail: z.boolean().optional().describe("Send a 6-digit code and magic link to the email field, and only record the submission once it is confirmed. Requires a visible email element."),
        design: FORM_DESIGN_SCHEMA.optional(),
        submissionAction: z.enum(["message", "redirect"]).optional().describe("Submission outcome: 'message' or 'redirect'"),
        redirectUrl: z.string().optional().describe("URL to redirect to if submissionAction is 'redirect'"),
        elements: z.array(FORM_ELEMENT_SCHEMA).optional().describe("Canvas elements in render order. The preferred way to build a form."),
      },
      handler: async (args) => call("/api/v1/forms", { method: "POST", body: JSON.stringify(args) }),
    },
    {
      name: "update_form",
      description: "Update a form by ID or slug. Omitted properties keep their current values. Passing `elements` replaces the whole canvas, so read the form with get_form first and send the full list back with your changes. Every element's elementStyle can be set here -- that is how a form is restyled or an element resized.",
      inputSchema: {
        id: z.union([z.number().int().positive(), z.string()]).describe("Form ID or slug"),
        name: z.string().optional(),
        slug: z.string().optional(),
        heading: z.string().optional(),
        introText: z.string().optional(),
        source: z.string().optional().describe("Contact source label shown on every contact who submits this form"),
        fields: z.array(FORM_FIELD_SCHEMA).optional(),
        submitLabel: z.string().optional(),
        successHeading: z.string().optional(),
        successText: z.string().optional(),
        successImage: z.string().optional().describe("Image URL shown in the thank-you popup"),
        submissionAction: z.enum(["message", "redirect"]).optional().describe("Submission outcome: 'message' shows a thank-you popup, 'redirect' sends them to redirectUrl"),
        redirectUrl: z.string().optional().describe("URL to redirect to if submissionAction is 'redirect'"),
        elements: z.array(FORM_ELEMENT_SCHEMA).optional().describe("Canvas elements in render order. Replaces the existing canvas."),
        notifyEmail: z.string().optional(),
        verifyEmail: z.boolean().optional().describe("Two-step email verification. Can be turned on or off on any form, including the seeded Contact and Newsletter ones."),
        design: FORM_DESIGN_SCHEMA.optional(),
      },
      handler: async ({ id, ...updates }) => call(`/api/v1/forms/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(updates) }),
    },
    {
      name: "delete_form",
      description: "Permanently delete a form and its recorded submissions by ID or slug. Every form can be deleted except Sign up / Log in, whose field list core account access depends on. Deleting the seeded Newsletter form also stops newsletter signups through it; deleting Contact stops messages being filed as contact submissions.",
      inputSchema: { id: z.union([z.number().int().positive(), z.string()]).describe("Form ID or slug") },
      handler: async ({ id }) => call(`/api/v1/forms/${encodeURIComponent(id)}`, { method: "DELETE" }),
    },
    {
      name: "list_form_submissions",
      description: "Every answer a form has collected, newest first, with the contact each response was matched to.",
      inputSchema: { id: z.union([z.number().int().positive(), z.string()]).describe("Form ID or slug") },
      handler: async ({ id }) => call(`/api/v1/forms/${encodeURIComponent(id)}/submissions`),
    },
    {
      name: "delete_form_submission",
      description: "Delete one recorded response. Any contact detail already promoted from it onto a contact record is kept -- remove those from the contact itself.",
      inputSchema: {
        id: z.union([z.number().int().positive(), z.string()]).describe("Form ID or slug"),
        submissionId: z.number().int().positive().describe("The submission id, from list_form_submissions"),
      },
      handler: async ({ id, submissionId }) =>
        call(`/api/v1/forms/${encodeURIComponent(id)}/submissions/${submissionId}`, { method: "DELETE" }),
    },
    {
      name: "place_form_on_page",
      description: "Place a saved form on a page as a form section. Adds a 'form' block with mode='saved' and savedFormId.",
      inputSchema: {
        pageId: z.number().int().positive().describe("The page ID to place the form on"),
        formId: z.union([z.number().int().positive(), z.string()]).describe("Form ID or slug to place"),
        position: z.union([z.enum(["top", "bottom"]), z.number().int().min(0)]).optional().describe("Where to place the form block ('top', 'bottom', or block index). Defaults to 'bottom'."),
      },
      handler: async ({ pageId, ...args }) => call(`/api/v1/pages/${pageId}/place-form`, { method: "POST", body: JSON.stringify(args) }),
    },
  ];
}
