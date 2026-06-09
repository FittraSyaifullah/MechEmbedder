import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("Missing .env.local");
  process.exit(1);
}

const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
const sensitive = /KEY|SECRET|TOKEN|PASSWORD|URL/i;

for (const line of lines) {
  const match = line.match(/^\s*([^#=]+)=(.*)$/);
  if (!match) continue;

  const name = match[1].trim();
  const value = match[2].trim().replace(/^"|"$/g, "");
  if (!name || !value) continue;

  const args = [
    "env",
    "add",
    name,
    "production",
    "--value",
    value,
    "--yes",
    "--force",
    "--non-interactive",
  ];
  if (sensitive.test(name)) args.push("--sensitive");

  try {
    execSync(`vercel ${args.map((part) => JSON.stringify(part)).join(" ")}`, {
      stdio: "pipe",
      timeout: 30_000,
    });
    console.log(`Set ${name}`);
  } catch (error) {
    console.error(`Failed ${name}:`, error.stderr?.toString() || error.message);
  }
}
