import { randomUUID } from "crypto";
import { pool } from "@/lib/db";
import { sanitizeBlogHtml } from "@/lib/sanitizeBlogHtml";

export type CtaButtonStyle = "gradient" | "outline";

export type CtaButton = {
  label: string;
  href: string;
  iconUrl: string;
  style: CtaButtonStyle;
  // gradient style
  colorFrom: string;
  colorTo: string;
  // outline style
  borderColor: string;
  textColor: string;
};

export type CtaBlock = {
  id: string;
  name: string;
  headingPlain: string;
  headingAccent: string;
  subheading: string;
  disclosure: string;
  buttons: CtaButton[];
  createdAt: string;
  updatedAt: string;
};

type CtaBlockRow = {
  id: string;
  name: string;
  heading_plain: string;
  heading_accent: string;
  subheading: string;
  disclosure: string;
  buttons: CtaButton[];
  created_at: Date;
  updated_at: Date;
};

function toCtaBlock(row: CtaBlockRow): CtaBlock {
  return {
    id: row.id,
    name: row.name,
    headingPlain: row.heading_plain,
    headingAccent: row.heading_accent,
    subheading: row.subheading,
    disclosure: row.disclosure,
    buttons: Array.isArray(row.buttons) ? row.buttons : [],
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

const DEFAULT_BUTTON: CtaButton = {
  label: "", href: "", iconUrl: "", style: "gradient",
  colorFrom: "#7c3aed", colorTo: "#4c1d95", borderColor: "#2563eb", textColor: "#1b1a17",
};

function normalizeButton(raw: Partial<CtaButton> | undefined): CtaButton {
  const b = { ...DEFAULT_BUTTON, ...raw };
  return {
    label: String(b.label || "").trim().slice(0, 80),
    href: String(b.href || "").trim().slice(0, 2000),
    iconUrl: String(b.iconUrl || "").trim().slice(0, 2000),
    style: b.style === "outline" ? "outline" : "gradient",
    colorFrom: String(b.colorFrom || DEFAULT_BUTTON.colorFrom).trim().slice(0, 20),
    colorTo: String(b.colorTo || DEFAULT_BUTTON.colorTo).trim().slice(0, 20),
    borderColor: String(b.borderColor || DEFAULT_BUTTON.borderColor).trim().slice(0, 20),
    textColor: String(b.textColor || DEFAULT_BUTTON.textColor).trim().slice(0, 20),
  };
}

export function normalizeCtaBlockInput(body: Record<string, unknown>) {
  const buttons = Array.isArray(body.buttons) ? body.buttons.slice(0, 4).map((b) => normalizeButton(b as Partial<CtaButton>)) : [];
  return {
    name: String(body.name || "").trim().slice(0, 150),
    headingPlain: String(body.headingPlain || "").trim().slice(0, 200),
    headingAccent: String(body.headingAccent || "").trim().slice(0, 200),
    subheading: String(body.subheading || "").trim().slice(0, 300),
    disclosure: String(body.disclosure || "").trim().slice(0, 300),
    buttons,
  };
}

export async function listCtaBlocks(): Promise<CtaBlock[]> {
  const result = await pool.query<CtaBlockRow>("SELECT * FROM blog_cta_blocks ORDER BY created_at DESC");
  return result.rows.map(toCtaBlock);
}

export async function getCtaBlock(id: string): Promise<CtaBlock | null> {
  const result = await pool.query<CtaBlockRow>("SELECT * FROM blog_cta_blocks WHERE id = $1", [id]);
  return result.rows[0] ? toCtaBlock(result.rows[0]) : null;
}

export async function getCtaBlocksByIds(ids: string[]): Promise<Map<string, CtaBlock>> {
  if (ids.length === 0) return new Map();
  const result = await pool.query<CtaBlockRow>("SELECT * FROM blog_cta_blocks WHERE id = ANY($1::uuid[])", [ids]);
  return new Map(result.rows.map((row) => [row.id, toCtaBlock(row)]));
}

export async function createCtaBlock(input: ReturnType<typeof normalizeCtaBlockInput>): Promise<CtaBlock> {
  const id = randomUUID();
  const result = await pool.query<CtaBlockRow>(
    `INSERT INTO blog_cta_blocks (id, name, heading_plain, heading_accent, subheading, disclosure, buttons)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [id, input.name, input.headingPlain, input.headingAccent, input.subheading, input.disclosure, JSON.stringify(input.buttons)]
  );
  return toCtaBlock(result.rows[0]);
}

export async function updateCtaBlock(id: string, input: ReturnType<typeof normalizeCtaBlockInput>): Promise<CtaBlock | null> {
  const result = await pool.query<CtaBlockRow>(
    `UPDATE blog_cta_blocks SET name=$2, heading_plain=$3, heading_accent=$4, subheading=$5, disclosure=$6, buttons=$7, updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, input.name, input.headingPlain, input.headingAccent, input.subheading, input.disclosure, JSON.stringify(input.buttons)]
  );
  return result.rows[0] ? toCtaBlock(result.rows[0]) : null;
}

export async function deleteCtaBlock(id: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM blog_cta_blocks WHERE id = $1", [id]);
  return (result.rowCount || 0) > 0;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderButton(button: CtaButton): string {
  if (!button.label || !button.href) return "";
  const icon = button.iconUrl
    ? `<img src="${escapeHtml(button.iconUrl)}" alt="" width="18" height="18" style="display:inline-block;vertical-align:middle;width:18px;height:18px;margin:0 6px 0 0;">`
    : "";
  const style = button.style === "outline"
    ? `background-color:#ffffff;color:${escapeHtml(button.textColor)};border:2px solid ${escapeHtml(button.borderColor)};border-radius:9999px;font-weight:bold;text-decoration:none;font-size:14px;text-align:center;`
    : `background:linear-gradient(135deg, ${escapeHtml(button.colorFrom)}, ${escapeHtml(button.colorTo)});color:#faf8f4;border:2px solid transparent;border-radius:9999px;font-weight:bold;text-decoration:none;font-size:14px;text-align:center;box-shadow:0 6px 16px rgba(76,29,149,0.3);`;
  return `<a href="${escapeHtml(button.href)}" target="_blank" rel="sponsored nofollow" style="display:inline-block;vertical-align:middle;width:190px;margin:5px;padding:10px 14px;${style}">${icon}<span style="display:inline-block;vertical-align:middle;">${escapeHtml(button.label)}</span></a>`;
}

/** The HTML a CTA block renders to, inserted in place of its
 * `<div data-cta-block="ID">` placeholder at blog-render time. Built from
 * trusted, server-stored fields (not the post author's raw HTML), but run
 * through sanitizeBlogHtml anyway -- defense in depth costs nothing here. */
export function renderCtaBlockHtml(block: CtaBlock): string {
  const heading = block.headingPlain || block.headingAccent
    ? `<p style="margin:0;font-size:18px;font-weight:bold;color:#1b1a17;">${escapeHtml(block.headingPlain)}${block.headingAccent ? ` <span style="color:#6d28d9;border-bottom:3px solid #f5a623;padding:0 0 2px 0;">${escapeHtml(block.headingAccent)}</span>` : ""}</p>`
    : "";
  const sub = block.subheading ? `<p style="margin:6px 0 18px;font-size:14px;color:#6d6457;">${escapeHtml(block.subheading)}</p>` : "";
  const buttons = block.buttons.map(renderButton).filter(Boolean).join("\n");
  const disclosure = block.disclosure ? `<p style="margin:14px 0 0;font-size:12px;color:#6d6457;">${escapeHtml(block.disclosure)}</p>` : "";
  const html = `<div style="margin:20px 0;padding:24px 20px;background:radial-gradient(circle, #f5f0ff, #ffffff);border:2px solid #f5a623;border-radius:24px;text-align:center;box-shadow:0 6px 20px rgba(245,166,35,0.12);">
${heading}
${sub}
${buttons}
${disclosure}
</div>`;
  return sanitizeBlogHtml(html);
}

const PLACEHOLDER_RE = /<div[^>]*\bdata-cta-block="([0-9a-f-]+)"[^>]*>\s*<\/div>/gi;

/** Expands every `<div data-cta-block="ID"></div>` placeholder in sanitized
 * post HTML into that block's live rendered markup. A placeholder whose
 * block was deleted is quietly dropped rather than shown broken. */
export async function expandCtaBlockPlaceholders(html: string): Promise<string> {
  const ids = Array.from(new Set(Array.from(html.matchAll(PLACEHOLDER_RE), (m) => m[1])));
  if (ids.length === 0) return html;
  const blocks = await getCtaBlocksByIds(ids);
  return html.replace(PLACEHOLDER_RE, (_match, id: string) => {
    const block = blocks.get(id);
    return block ? renderCtaBlockHtml(block) : "";
  });
}

export function ctaBlockPlaceholder(id: string): string {
  return `<div data-cta-block="${id}"></div>`;
}
