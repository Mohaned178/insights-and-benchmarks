// Starts Medusa for integration-tests only. Not part of the published package.
import { defineConfig } from "@medusajs/framework/utils"

module.exports = defineConfig({
  admin: { disable: true },
  modules: [{ resolve: "./src/modules/weekly-check" }],
})
