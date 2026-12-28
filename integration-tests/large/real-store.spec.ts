// The real store of docs/Real_Store_Test.md, as orders inside Medusa.
import { existsSync } from "node:fs"
import { join } from "node:path"
import type { IProductModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { dayOf, groupOf, GROUPS, sideOf, weekOf } from "../../accuracy/groups"
import { cleanSales, readSales, type Sale } from "../../accuracy/read-sales"
import { runCheck } from "../../src/check/run-check"
import { checkWeek, type EngineResult } from "../../src/engine"
import { WEEKLY_CHECK_MODULE } from "../../src/modules/weekly-check"
import type WeeklyCheckService from "../../src/modules/weekly-check/service"
import { copyOrders, type TestOrder } from "../orders"

const FILE = join(__dirname, "../../docs/online+retail+ii/online_retail_II.xlsx")
const hasFile = existsSync(FILE)
if (!hasFile) console.warn(`Real store test skipped: ${FILE} is not on this computer.`)

jest.setTimeout(300_000)

const WEEK = 40 // 6 September 2010
const FIRST_WEEK = WEEK - 12 // 14 June 2010
const NOW = new Date("2010-09-13T09:00Z")

const toMoment = (excelDate: number) => new Date((excelDate - 25569) * 24 * 60 * 60 * 1000)

/** The engine alone, on the same sales. */
const checkWithoutMedusa = (sales: Sale[], isLeftOut: (sale: Sale) => boolean): EngineResult => {
  const sections = GROUPS.flatMap(([group]) =>
    ["UK", "abroad"].map((side) => ({ path: [group], side, weeks: Array(13).fill(0) }))
  )
  for (const sale of sales) {
    if (isLeftOut(sale)) continue
    const group = groupOf(sale.description)
    const side = sideOf(sale.country)
    const section = sections.find(({ path, side: other }) => path[0] === group && other === side)!
    section.weeks[weekOf(sale.date) - FIRST_WEEK]++
  }
  return checkWeek({ week: dayOf(WEEK), weekCount: 13, sections })
}

;(hasFile ? describe : describe.skip)("the real store inside Medusa", () => {
  medusaIntegrationTestRunner({
    testSuite: ({ dbConnection, getContainer }) => {
      const checkInMedusa = async () => {
        await runCheck(getContainer(), NOW)
        return getContainer().resolve<WeeklyCheckService>(WEEKLY_CHECK_MODULE).listWeeklyChecks()
      }

      let sales: Sale[]
      let kitchen: string

      beforeAll(async () => {
        sales = cleanSales(readSales(FILE)).filter(
          ({ date }) => weekOf(date) >= FIRST_WEEK && weekOf(date) <= WEEK
        )
        const productModule: IProductModuleService = getContainer().resolve(Modules.PRODUCT)
        const categories = await productModule.createProductCategories(
          GROUPS.map(([name]) => ({ name }))
        )
        const products = await productModule.createProducts(
          categories.map(({ id, name }) => ({ title: name, category_ids: [id] }))
        )
        const productOf = new Map(products.map(({ id, title }) => [title, id]))
        kitchen = productOf.get("kitchen")!

        const orders = new Map<string, TestOrder>()
        for (const { invoice, date, country, description, quantity, price } of sales) {
          const order = orders.get(invoice) ?? {
            date: toMoment(date).toISOString(),
            country: sideOf(country) === "UK" ? "gb" : "de",
            channel: "sc_web",
            lines: [],
          }
          orders.set(invoice, order)
          order.lines.push({ product: productOf.get(groupOf(description)), quantity, price })
        }
        expect([orders.size, sales.length]).toEqual([4_287, 97_083])

        const dayBefore = { date: "2010-06-13T12:00:00Z", country: "gb", channel: "sc_web", lines: [{}] }
        await copyOrders(getContainer(), dbConnection, [dayBefore, ...orders.values()])
      })

      it("finds nothing in a normal week, with the same numbers as the engine alone", async () => {
        const alone = checkWithoutMedusa(sales, () => false)
        if (alone.status !== "none") throw new Error(`expected none, got ${alone.status}`)

        expect(await checkInMedusa()).toEqual([
          expect.objectContaining({
            week_start: "2010-09-06",
            status: "none",
            section: null,
            history: alone.weeks,
            usual_count: alone.usual,
            week_count: alone.current,
            store_change_pct: expect.closeTo(alone.storeChangePct, 3),
          }),
        ])
      })

      it("finds the kitchen sales in the UK when they stop", async () => {
        await dbConnection.raw(
          `update order_item set quantity = 0, raw_quantity = '{"value": "0", "precision": 20}'
           from order_line_item, "order", order_address
           where order_line_item.id = order_item.item_id and order_line_item.product_id = ?
             and "order".id = order_item.order_id and "order".created_at >= '2010-09-06Z'
             and order_address.id = "order".shipping_address_id and order_address.country_code = 'gb'`,
          [kitchen]
        )
        const alone = checkWithoutMedusa(
          sales,
          ({ description, country, date }) =>
            weekOf(date) === WEEK && groupOf(description) === "kitchen" && sideOf(country) === "UK"
        )
        if (alone.status !== "finding") throw new Error(`expected finding, got ${alone.status}`)

        expect(await checkInMedusa()).toEqual([
          expect.objectContaining({
            status: "finding",
            section: { path: ["kitchen"], side: "United Kingdom" },
            usual_count: 1902.25,
            week_count: 0,
            history: alone.weeks,
            store_change_pct: expect.closeTo(alone.storeChangePct, 3),
          }),
        ])
      })
    },
  })
})
