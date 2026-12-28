import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { WEEKLY_CHECK_MODULE } from "../../src/modules/weekly-check"
import type WeeklyCheckService from "../../src/modules/weekly-check/service"
import type { NewWeeklyCheck } from "../../src/modules/weekly-check/service"

const row: NewWeeklyCheck = {
  week_start: "2026-12-21",
  status: "finding",
  section: { path: ["Clothing", "Dresses"], side: "Market" },
  usual_count: 90,
  week_count: 0,
  store_change_pct: -18.5,
  usual_money: 80000.55,
  week_money: 0,
  currency: "eur",
  history: [90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 0],
  sections: null,
  engine_version: "1",
}

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const service = (): WeeklyCheckService => getContainer().resolve(WEEKLY_CHECK_MODULE)
    const rows = () => service().listWeeklyChecks()

    describe("weekly_check", () => {
      it("gives a row back as it was saved", async () => {
        await service().saveOnce(row)

        expect(await rows()).toEqual([expect.objectContaining(row)])
      })

      it("keeps the first row of a week", async () => {
        await service().saveOnce(row)
        await service().saveOnce({ ...row, usual_count: 1 })

        expect(await rows()).toEqual([expect.objectContaining({ usual_count: 90 })])
      })

      it("keeps one row when two are saved at the same moment", async () => {
        await Promise.all([service().saveOnce(row), service().saveOnce(row)])

        expect(await rows()).toHaveLength(1)
      })

      it("does not hide any other error", async () => {
        const wrong = { ...row, status: "wrong" as NewWeeklyCheck["status"] }

        await expect(service().saveOnce(wrong)).rejects.toThrow()
        expect(await rows()).toEqual([])
      })

      it("knows which weeks are saved", async () => {
        expect(await service().hasWeek("2026-12-21")).toBe(false)

        await service().saveOnce(row)

        expect(await service().hasWeek("2026-12-21")).toBe(true)
        expect(await service().hasWeek("2026-12-14")).toBe(false)
      })
    })
  },
})
