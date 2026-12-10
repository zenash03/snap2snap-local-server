import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@app/shared/validators": path.resolve(
        __dirname,
        "../../packages/shared/src/validators.ts"
      ),
      "@app/shared/themes": path.resolve(
        __dirname,
        "../../packages/shared/src/themes.ts"
      ),
      "@app/shared/schema": path.resolve(
        __dirname,
        "../../packages/shared/src/schema.ts"
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
  },
});
