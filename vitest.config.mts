import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": src,
      // "server-only" throws outside a React Server Components build; it has no runtime job in tests.
      "server-only": fileURLToPath(new URL("./test/empty.ts", import.meta.url)),
    },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Logic tests run in Node; component tests opt into jsdom with a file comment.
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    restoreMocks: true,
  },
});
