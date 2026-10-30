import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MIN_NODE = [22, 23, 4] as const;

function parseNodeVersion(version: string): number[] {
  return version.split("-")[0].split(".").map(Number);
}

function nodeVersionAtLeast(current: string, minimum: readonly number[]): boolean {
  const cur = parseNodeVersion(current);
  for (let i = 0; i < 3; i++) {
    const a = cur[i] ?? 0;
    const b = minimum[i] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return true;
}

if (!nodeVersionAtLeast(process.versions.node, MIN_NODE)) {
  throw new Error(
    `Node.js 22.23.4+ is required (current: ${process.versions.node}).`,
  );
}

const envPath = resolve(dirname(fileURLToPath(import.meta.url)), "../.env");

try {
  const text = readFileSync(envPath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
} catch {
  // Entry points still support --env-file; skip if .env is absent.
}
