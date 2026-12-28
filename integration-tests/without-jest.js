// Runs Medusa's test runner in plain Node, for scripts that are not Jest tests.
// The runner creates a temporary database and deletes it at the end.
const { transformFileSync } = require("@swc/core")

process.env.MEDUSA_DISABLE_TELEMETRY = "true"

require.extensions[".ts"] = (module, file) => {
  const options = { jsc: { parser: { syntax: "typescript" }, target: "es2021" }, module: { type: "commonjs" } }
  module._compile(transformFileSync(file, options).code, file)
}

module.exports = function withoutJest(main, runnerOptions = {}) {
  const { medusaIntegrationTestRunner } = require("@medusajs/test-utils")

  // The runner expects Jest's hooks.
  const hooks = {}
  for (const name of ["beforeAll", "beforeEach", "afterEach", "afterAll"]) {
    globalThis[name] = (run) => (hooks[name] = run)
  }
  globalThis.describe = (_, run) => run()

  medusaIntegrationTestRunner({
    ...runnerOptions,
    testSuite: async (options) => {
      let exitCode = 0
      try {
        await hooks.beforeAll()
        await hooks.beforeEach()
        await main(options)
      } catch (error) {
        console.error(error)
        exitCode = 1
      }
      await hooks.afterAll()
      process.exit(exitCode)
    },
  })
}
