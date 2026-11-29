import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    environment: "node",
    silent: false,
    reporters: ["verbose"],
    include: ["evals/extraction.test.ts"],
  },
});
