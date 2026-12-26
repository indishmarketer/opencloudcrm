import { spawnSync } from "node:child_process";

const OPENNEXT_VERSION = "1.21.0";

const env = {
  ...process.env,
  CLOUDFLARE_BUILD: "1",
  NODE_OPTIONS: process.env.NODE_OPTIONS || "--max-old-space-size=4096",
};

const result = spawnSync(
  process.platform === "win32" ? "npx.cmd" : "npx",
  ["--yes", `@opennextjs/cloudflare@${OPENNEXT_VERSION}`, "build"],
  {
    stdio: "inherit",
    env,
  },
);

if (result.error) {
  console.error("Failed to launch @opennextjs/cloudflare build:", result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
