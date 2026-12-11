import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { createDirectoryMcpTools } from "../scripts/mcp/directory.mjs";
import { createTools } from "../scripts/mcp/tools.mjs";

test("directory MCP editing sends a partial update and keeps review separate", async () => {
  const calls = [];
  const tools = createDirectoryMcpTools(async (operation, args) => calls.push({ operation, args }));
  const tool = (name) => tools.find((item) => item.name === name);

  const edit = tool("update_directory_tool");
  await edit.handler(z.object(edit.inputSchema).parse({
    id: 42,
    description: "Compare APIs.\n\n## Features\n- Export results",
    screenshots: ["https://tool.example/screenshot.webp"],
  }));
  const review = tool("review_directory_tool");
  await review.handler(z.object(review.inputSchema).parse({ id: 42, action: "approve" }));

  assert.deepEqual(calls, [
    { operation: "update", args: { id: 42, description: "Compare APIs.\n\n## Features\n- Export results", screenshots: ["https://tool.example/screenshot.webp"] } },
    { operation: "review", args: { id: 42, action: "approve" } },
  ]);
  assert.equal(z.object(tool("delete_directory_tool").inputSchema).safeParse({ id: 42 }).success, false);
});

test("the local MCP client uses the scoped administration endpoints", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ ok: true }));
  const tools = createTools("https://directory.example", "test-token");
  await tools.find((item) => item.name === "list_directory_listings").handler({ status: "pending" });
  await tools.find((item) => item.name === "update_directory_tool").handler({ id: 3, tagline: "A new tagline" });
  await tools.find((item) => item.name === "review_directory_tool").handler({ id: 3, action: "approve" });

  assert.equal(fetch.mock.calls[0].arguments[0].pathname, "/api/v1/directory/manage/tools");
  assert.equal(fetch.mock.calls[0].arguments[0].search, "?status=pending");
  assert.equal(fetch.mock.calls[1].arguments[0].pathname, "/api/v1/directory/manage/tools/3");
  assert.equal(fetch.mock.calls[1].arguments[1].method, "PATCH");
  assert.deepEqual(JSON.parse(fetch.mock.calls[1].arguments[1].body), { tagline: "A new tagline" });
  assert.equal(fetch.mock.calls[2].arguments[0].pathname, "/api/v1/directory/manage/tools/3/review");
  assert.deepEqual(JSON.parse(fetch.mock.calls[2].arguments[1].body), { action: "approve" });
});
