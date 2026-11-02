import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

let loaded = false;

/** Load apps/api/.env before importing @app/shared/db (tsx --env-file can run too late on Windows). */
export function loadApiEnv() {
  if (loaded) return;

  const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const envPath = path.join(apiRoot, ".env");
  if (!existsSync(envPath)) {
    loaded = true;
    return;
  }

  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  loaded = true;
}
