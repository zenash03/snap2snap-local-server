import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

/** @typedef {[number, number, number]} SemVerParts */

export const MIN_NODE_VERSION = "22.23.4";

/** @param {string} version */
function parseVersion(version) {
  return version.split("-")[0].split(".").map((part) => Number(part));
}

/**
 * @param {string} current
 * @param {string} minimum
 */
export function isNodeVersionAtLeast(current, minimum) {
  const cur = parseVersion(current);
  const min = parseVersion(minimum);
  for (let i = 0; i < 3; i++) {
    const a = cur[i] ?? 0;
    const b = min[i] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }
  return true;
}

export function assertMinNodeVersion(minimum = MIN_NODE_VERSION) {
  if (isNodeVersionAtLeast(process.versions.node, minimum)) return;
  console.error(
    `Node.js ${minimum} or later is required (current: ${process.versions.node}).`,
  );
  process.exit(1);
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  assertMinNodeVersion();
}
