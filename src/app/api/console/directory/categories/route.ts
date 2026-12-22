import { NextRequest, NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/apiTokens";
import { pool, isUniqueViolation } from "@/lib/db";
import { slugify } from "@/lib/directory";

export async function GET(req: NextRequest) {
  if (!(await authorizeRequest(req, "directory_admin:read")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await pool.query(
    `SELECT c.id, c.slug, c.name, c.description, c.sort_order,
            COUNT(t.id)::int AS tool_count
     FROM directory_categories c
     LEFT JOIN directory_tools t ON t.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`
  );
  return NextResponse.json({ categories: result.rows });
}

export async function POST(req: NextRequest) {
  if (!(await authorizeRequest(req, "directory_admin:write")).ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name, description, sort_order } = await req.json();
  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }

  const slug = slugify(name);
  try {
    const result = await pool.query(
      `INSERT INTO directory_categories (slug, name, description, sort_order)
       VALUES ($1, $2, $3, $4) RETURNING id, slug, name, description, sort_order`,
      [slug, name, description || null, Number.isInteger(sort_order) ? sort_order : 0]
    );
    return NextResponse.json({ category: result.rows[0] });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "A category with that name already exists." }, { status: 400 });
    }
    throw err;
  }
}
