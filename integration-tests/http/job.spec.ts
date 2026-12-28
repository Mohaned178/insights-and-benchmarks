import { inspect } from "node:util"
import { asValue } from "@medusajs/framework/awilix"
import type {
  IProductModuleService,
  ISalesChannelModuleService,
  IWorkflowEngineService,
  MedusaContainer,
} from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { runCheck } from "../../src/check/run-check"
import { WEEKLY_CHECK_MODULE } from "../../src/modules/weekly-check"
import type WeeklyCheckService from "../../src/modules/weekly-check/service"
import { copyOrders, type TestOrder } from "../orders"

const NOW = new Date("2026-12-28T09:00Z")
const DAY = 24 * 60 * 60 * 1000

// Example 3a of the engine's plan: 500 lines a week, then no dresses are sold in Market.
const expected = {
  week_start: "2026-12-21",
  status: "finding",
  section: { path: ["Clothing", "Dresses"], side: "Market" },
  usual_count: 90,
  week_count: 0,
  store_change_pct: -18,
  usual_money: 1800,
  week_money: 0,
  currency: "eur",
  history: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 0],
  sections: null,
  engine_version: "1",
}

medusaIntegrationTestRunner({
  testSuite: ({ dbConnection, getContainer }) => {
    const rows = (): Promise<unknown[]> =>
      getContainer().resolve<WeeklyCheckService>(WEEKLY_CHECK_MODULE).listWeeklyChecks()

    /** The same container, with another Query. */
    const withQuery = (graph: (request: any) => unknown): MedusaContainer => {
      const scope = getContainer().createScope() as MedusaContainer
      scope.register(ContainerRegistrationKeys.QUERY, asValue({ graph }))
      return scope
    }
    const failingOnOrders = () => {
      const query = getContainer().resolve(ContainerRegistrationKeys.QUERY)
      return withQuery((request) => {
        if (request.filters?.id?.$gt !== undefined) throw new Error("buyer@example.com order_123")
        return query.graph(request)
      })
    }

    let market: string

    beforeAll(async () => {
      const productModule: IProductModuleService = getContainer().resolve(Modules.PRODUCT)
      const channelModule: ISalesChannelModuleService = getContainer().resolve(Modules.SALES_CHANNEL)
      const [clothing, home] = await productModule.createProductCategories([
        { name: "Clothing" },
        { name: "Home" },
      ])
      const [dresses, shirts] = await productModule.createProductCategories([
        { name: "Dresses", parent_category_id: clothing.id },
        { name: "Shirts", parent_category_id: clothing.id },
      ])
      const products = await productModule.createProducts(
        [dresses, shirts, home].map(({ id, name }) => ({ title: name, category_ids: [id] }))
      )
      const [webChannel, marketChannel] = await channelModule.createSalesChannels([
        { name: "Web" },
        { name: "Market" },
      ])
      market = marketChannel.id

      const order = (date: number, channel: string, counts: number[]): TestOrder => ({
        date: new Date(date).toISOString(),
        channel,
        lines: counts.flatMap((count, i) =>
          Array.from({ length: count }, () => ({ product: products[i].id, quantity: 2, price: 10 }))
        ),
      })
      const lastWeek = Date.parse("2026-12-22T12:00Z")
      await copyOrders(getContainer(), dbConnection, [
        order(Date.parse("2026-09-22T12:00Z"), webChannel.id, [1]), // so that the store has 13 weeks
        ...Array.from({ length: 13 }, (_, week) => lastWeek - (12 - week) * 7 * DAY).flatMap((date) => [
          order(date, webChannel.id, [60, 30, 210]),
          order(date, market, [date === lastWeek ? 0 : 90, 20, 90]),
        ]),
      ])
    })

    describe("runCheck", () => {
      it("saves the week, and does not read again", async () => {
        await runCheck(getContainer(), NOW)
        const saved = await rows()

        expect(saved).toEqual([expect.objectContaining(expected)])

        await runCheck(
          withQuery(() => {
            throw new Error("read again")
          }),
          NOW
        )

        expect(await rows()).toEqual(saved)
      })

      it("saves one row when it runs twice at the same time", async () => {
        await Promise.all([runCheck(getContainer(), NOW), runCheck(getContainer(), NOW)])

        expect(await rows()).toEqual([expect.objectContaining(expected)])
      })

      it("saves nothing when it stops halfway, then a correct row", async () => {
        await expect(runCheck(failingOnOrders(), NOW)).rejects.toThrow()
        expect(await rows()).toEqual([])

        await runCheck(getContainer(), NOW)

        expect(await rows()).toEqual([expect.objectContaining(expected)])
      })

      it("never passes on the text of an error", async () => {
        const error = await runCheck(failingOnOrders(), NOW).catch((error) => error)

        expect(error.message).toMatch(/^The weekly check for 2026-12-21 failed: Error\n +at /)
        expect(inspect(error)).not.toMatch(/buyer@example\.com|order_123/)
      })

      it("keeps the name of a deleted channel", async () => {
        const channelModule: ISalesChannelModuleService = getContainer().resolve(Modules.SALES_CHANNEL)
        await channelModule.softDeleteSalesChannels([market])

        await runCheck(getContainer(), NOW)

        expect(await rows()).toEqual([expect.objectContaining({ section: expected.section })])
      })
    })

    it("runs as a job of Medusa", async () => {
      await dbConnection.raw(`truncate "order" cascade`)
      const engine: IWorkflowEngineService = getContainer().resolve(Modules.WORKFLOW_ENGINE)

      await engine.run("job-weekly-check", {})

      expect(await rows()).toEqual([
        expect.objectContaining({ status: "not_enough_data", history: [], week_count: null }),
      ])
    })
  },
})
