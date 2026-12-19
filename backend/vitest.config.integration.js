const { defineConfig } = require("vitest/config");

module.exports = defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["**/*.integration.test.js"],
    exclude: ["**/node_modules/**"],
    setupFiles: ["./test/setup.js"],
    hookTimeout: 30000,
    // Each test file gets its own isolated module registry, so its own
    // PrismaClient with its own connection pool. Running files in parallel
    // against the single local test Postgres instance was exhausting pooled
    // connections and intermittently failing $transaction calls — running
    // files sequentially is the simplest fix for a one-DB local-dev setup.
    fileParallelism: false,
  },
});
