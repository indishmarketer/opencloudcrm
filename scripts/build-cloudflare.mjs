import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const NEXT_CLOUDFLARE_VERSION = "16.4.5";
const OPENNEXT_VERSION = "1.21.0";
const WRANGLER_VERSION = "4.177.0";

const env = {
  ...process.env,
  CLOUDFLARE_BUILD: "1",
  NODE_OPTIONS: process.env.NODE_OPTIONS || "--max-old-space-size=4096",
};

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const openNextBin = path.join(
  process.cwd(),
  "node_modules",
  ".bin",
  process.platform === "win32" ? "opennextjs-cloudflare.cmd" : "opennextjs-cloudflare",
);
const openNextPkg = path.join(process.cwd(), "node_modules", "@opennextjs", "cloudflare", "package.json");

// Ensure @opennextjs/cloudflare (and a peer-compatible Next.js 16.4.5+) is
// present in node_modules so esbuild can resolve open-next.config.ts without
// modifying package-lock.json (which Docker's `npm ci` requires to match
// package.json).
if (!fs.existsSync(openNextPkg) || !fs.existsSync(openNextBin)) {
  console.log(
    `Installing next@${NEXT_CLOUDFLARE_VERSION}, @opennextjs/cloudflare@${OPENNEXT_VERSION}, and wrangler@${WRANGLER_VERSION} (--no-save)...`,
  );
  const install = spawnSync(
    npmCmd,
    [
      "install",
      "--no-save",
      "--no-audit",
      "--no-fund",
      `next@${NEXT_CLOUDFLARE_VERSION}`,
      `@opennextjs/cloudflare@${OPENNEXT_VERSION}`,
      `wrangler@${WRANGLER_VERSION}`,
    ],
    { stdio: "inherit", env },
  );
  if (install.error) {
    console.error("Failed to install @opennextjs/cloudflare:", install.error);
    process.exit(1);
  }
  if ((install.status ?? 1) !== 0) {
    process.exit(install.status ?? 1);
  }
}

const result = spawnSync(openNextBin, ["build"], {
  stdio: "inherit",
  env,
});

if (result.error) {
  console.error("Failed to launch @opennextjs/cloudflare build:", result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
