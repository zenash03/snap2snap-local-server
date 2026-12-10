// Regenerates themes/theme.schema.json from the zod schema in src/themes.ts,
// so editors can autocomplete and check theme files. Run: pnpm themes:schema
import { writeFileSync } from "node:fs";
import { zodToJsonSchema } from "zod-to-json-schema";
import { themeDefinitionSchema } from "../dist/themes.js";

const schema = zodToJsonSchema(themeDefinitionSchema, { name: "EventTheme", $refStrategy: "none" });
schema.title = "Snap2Snap event theme";
schema.description =
  "One theme for the guest page and collage frames. See docs/event-themes-plan.md. " +
  "Contrast rules are checked by the sync script, not by this schema.";
writeFileSync(new URL("../themes/theme.schema.json", import.meta.url), `${JSON.stringify(schema, null, 2)}\n`);
console.log("Wrote themes/theme.schema.json");
