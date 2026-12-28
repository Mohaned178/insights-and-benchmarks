const { loadEnv } = require("@medusajs/framework/utils")

process.env.MEDUSA_DISABLE_TELEMETRY = "true"

// DB_USERNAME and DB_PASSWORD of the local PostgreSQL, from .env.
loadEnv("development", process.cwd())

module.exports = {
  ...require("../jest.config.js"),
  roots: ["<rootDir>"],
  setupFiles: ["<rootDir>/setup.js"],
  testTimeout: 120_000,
}
