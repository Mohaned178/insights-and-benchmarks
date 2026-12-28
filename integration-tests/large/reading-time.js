// Design, section 10, point 7: 100,000 orders in 13 weeks are read in under two minutes,
// and memory does not grow with the number of orders.
// Plain Node, because Jest makes the reading itself about twice as slow. Run: pnpm measure:reading
const assert = require("node:assert")
const { monitorEventLoopDelay } = require("node:perf_hooks")
const { transformFileSync } = require("@swc/core")

process.env.NODE_ENV = "test"
process.env.MEDUSA_DISABLE_TELEMETRY = "true"

require.extensions[".ts"] = (module, file) => {
  const options = { jsc: { parser: { syntax: "typescript" }, target: "es2021" }, module: { type: "commonjs" } }
  module._compile(transformFileSync(file, options).code, file)
}

const { ContainerRegistrationKeys, Modules } = require("@medusajs/framework/utils")
const { medusaIntegrationTestRunner } = require("@medusajs/test-utils")
const { readOrders } = require("../../src/check/read-orders")
const { createOrders } = require("../orders")

const FROM = new Date("2026-09-27T00:00:00Z")
const TO = new Date("2026-12-29T00:00:00Z")
const OLDER = 300_000 // orders before the 13 weeks, without lines, because they are never read
const ORDERS = 100_000
const LINES = 3

async function createProducts(container) {
  const productModule = container.resolve(Modules.PRODUCT)
  const level = (count, parents) =>
    productModule.createProductCategories(
      Array.from({ length: count }, (_, i) => ({
        name: `Category ${parents.length}-${i}`,
        parent_category_id: parents[i % parents.length]?.id,
      }))
    )
  const lowest = await level(60, await level(30, await level(10, [])))

  const products = await productModule.createProducts(
    Array.from({ length: 1000 }, (_, i) => ({
      title: `Product ${i}`,
      category_ids: [lowest[i % lowest.length].id],
    }))
  )
  return products.map(({ id }) => id)
}

/** Copies one real order inside PostgreSQL. IDs grow with the date, as Medusa's do. */
async function copyOrders(container, db, products) {
  const [template] = await createOrders(container, db, [
    { date: "2026-01-01T00:00:00Z", country: "eg", lines: [{ product: products[0] }] },
  ])
  const first = OLDER + 1
  const last = OLDER + ORDERS
  const id = (prefix, number) => `'${prefix}_' || lpad((${number})::text, 26, '0')`
  const copy = (table, rows, changes, where = "true", values = []) =>
    db.raw(
      `insert into "${table}" select r.* from "${table}" t, ${rows},
         lateral jsonb_populate_record(t, jsonb_build_object(${changes})) r where ${where}`,
      values
    )
  const orders = (from, to, createdAt, address) =>
    copy(
      "order",
      `generate_series(${from}, ${to}) g`,
      `'id', ${id("order", "g")}, 'display_id', g + 1, 'shipping_address_id', ${address}, 'created_at', ${createdAt}`,
      "t.id = ?",
      [template]
    )
  const everyOrder = `generate_series(${first}, ${last}) g`
  const everyLine = `${everyOrder}, generate_series(1, ${LINES}) k`

  await Promise.all([
    orders(1, OLDER, `timestamptz '2026-09-27Z' - (${first} - g) * interval '1000 days' / ${OLDER}`, "null"),
    copy("order_address", everyOrder, `'id', ${id("ordaddr", "g")}`).then(() =>
      orders(first, last, `timestamptz '2026-09-28Z' + (g - ${first}) * interval '91 days' / ${ORDERS}`, id("ordaddr", "g"))
    ),
    copy(
      "order_line_item",
      everyLine,
      `'id', ${id("ordli", "g * 10 + k")}, 'product_id', (?::text[])[1 + (g * ${LINES} + k) % ${products.length}]`,
      "true",
      [products]
    ),
  ])
  await copy(
    "order_item",
    everyLine,
    `'id', ${id("orditem", "g * 10 + k")}, 'order_id', ${id("order", "g")}, 'item_id', ${id("ordli", "g * 10 + k")}`
  )
  await db.raw("analyze")
}

function memory() {
  global.gc()
  return process.memoryUsage().heapUsed / 1e6
}

async function measure(query, { limit = Infinity, pageSize } = {}) {
  const pauses = monitorEventLoopDelay({ resolution: 10 })
  let orders = 0
  let lines = 0
  let withCategory = 0
  let early

  pauses.enable()
  const start = performance.now()
  for await (const page of readOrders(query, FROM, TO, pageSize)) {
    orders += page.length
    for (const { items } of page) {
      lines += items.length
      withCategory += items.filter(({ product }) => product?.categories.length === 1).length
    }
    if (early === undefined && orders >= ORDERS / 4) early = memory()
    if (orders >= limit) break
  }
  const seconds = (performance.now() - start) / 1000
  pauses.disable()

  return {
    orders,
    lines,
    withCategory,
    seconds: Math.round(seconds * 10) / 10,
    memoryGrowthMB: early === undefined ? undefined : Math.round((memory() - early) * 10) / 10,
    longestPauseMs: Math.round(pauses.max / 1e6),
  }
}

async function main({ dbConnection, getContainer }) {
  await copyOrders(getContainer(), dbConnection, await createProducts(getContainer()))
  const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
  await measure(query, { limit: 1000 }) // the first queries are slower

  const result = await measure(query)
  console.table([result])

  assert.equal(result.orders, ORDERS)
  assert.equal(result.lines, ORDERS * LINES)
  assert.equal(result.withCategory, ORDERS * LINES)
  assert(result.memoryGrowthMB < 10, "memory grows with the number of orders")
  assert(result.seconds < 120, "reading takes two minutes or more")
}

// Medusa's test runner expects Jest's hooks. It creates a temporary database and deletes it.
const hooks = {}
for (const name of ["beforeAll", "beforeEach", "afterEach", "afterAll"]) {
  globalThis[name] = (run) => (hooks[name] = run)
}
globalThis.describe = (_, run) => run()

medusaIntegrationTestRunner({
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
